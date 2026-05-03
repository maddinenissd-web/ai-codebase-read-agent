import { createClient } from "@/lib/supabase/server"
import { type NextRequest, NextResponse } from "next/server"
import { generateText } from "ai"
import { createGroq } from "@ai-sdk/groq"
import { z } from "zod"

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
})
import {
  extractMetadata,
  compactSummary,
  extractQueryTerms,
  scoreFile,
  truncateContent,
  withLineNumbers,
  buildStaticAnalysis,
  type FileRecord,
} from "@/lib/code-analysis"

export const maxDuration = 60

// Structured output schema. Per AI SDK 6 + OpenAI strict mode rules,
// we avoid optional() and use sensible defaults / required arrays instead.
const analysisSchema = z.object({
  answer: z
    .string()
    .describe(
      "A clear, comprehensive answer to the user's question, written in plain language. Reference specific files, functions, and behaviors. Use Markdown-style fenced code blocks (```lang ... ```) when showing more than a couple lines, and backticks for inline identifiers. 2-6 paragraphs.",
    ),
  reasoning: z
    .string()
    .describe(
      "A short note (1-3 sentences) on how you analyzed the code: which files you read, what structure or patterns you identified, and how you connected them to answer the question.",
    ),
  references: z
    .array(
      z.object({
        file_path: z.string().describe("Exact file path as shown in the FILE: header."),
        relevance: z.enum(["high", "medium", "low"]),
        role: z
          .string()
          .describe('Short label (2-5 words) for what this file does, e.g. "Auth handler", "DB query helper".'),
        explanation: z
          .string()
          .describe("Why this file matters to the answer and what it does (1-3 sentences)."),
        key_lines: z
          .array(
            z.object({
              line: z.number().describe("1-based line number from the source you read."),
              content: z.string().describe("The exact code on that line, trimmed."),
              note: z.string().describe("What this line does and why it matters to the answer."),
            }),
          )
          .describe("Up to 5 key lines from this file that directly answer the question. Empty array if none specific."),
      }),
    )
    .describe("Files that contribute to answering the question, sorted by importance. Up to 8."),
  concepts: z
    .array(
      z.object({
        name: z.string().describe('Name of a code concept or pattern, e.g. "Server Action", "Optimistic UI".'),
        description: z.string().describe("Brief description of how this concept appears in the analyzed code."),
      }),
    )
    .describe("0-5 key concepts identified in the analyzed code."),
  follow_up_questions: z
    .array(z.string())
    .describe("2-4 helpful follow-up questions the user might naturally ask next."),
})

type AnalysisOutput = z.infer<typeof analysisSchema>

// Defensively extract a JSON object from model output. Even with json_object
// mode, some models occasionally wrap output in ```json fences, prepend a
// preamble, or add trailing commentary. This finds the first balanced { ... }
// block and returns it.
function extractJson(text: string): string {
  if (!text) throw new Error("Empty response from model")
  const trimmed = text.trim()
  // Strip markdown code fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  if (fenceMatch) return fenceMatch[1].trim()
  // If it already starts with {, assume it's JSON
  if (trimmed.startsWith("{")) return trimmed
  // Otherwise, find the first balanced JSON object in the text
  const start = trimmed.indexOf("{")
  if (start === -1) throw new Error("No JSON object found in model response")
  let depth = 0
  let inString = false
  let escape = false
  for (let i = start; i < trimmed.length; i++) {
    const ch = trimmed[i]
    if (escape) {
      escape = false
      continue
    }
    if (ch === "\\") {
      escape = true
      continue
    }
    if (ch === '"') {
      inString = !inString
      continue
    }
    if (inString) continue
    if (ch === "{") depth++
    else if (ch === "}") {
      depth--
      if (depth === 0) return trimmed.slice(start, i + 1)
    }
  }
  throw new Error("Unbalanced JSON in model response")
}

const SYSTEM_PROMPT = `You are an expert code analyst working inside a developer's project. Your job is to read the provided source files carefully, understand their structure, dependencies, and behavior, then answer the developer's question with accurate, contextual references.

Hard rules:
- Base your answer ONLY on the code provided below. Do not invent files, functions, types, or behaviors that are not present.
- When citing line numbers, use the line numbers shown in the left margin of each file (1-based).
- File paths must match exactly what appears in the "FILE:" header of each block.
- If the question cannot be answered from the provided code, say so clearly and explain what information is missing or what the user could do (e.g. upload more files, look at a specific path).
- Be precise. Prefer concrete code references over abstract explanation.
- When multiple files contribute, explain the relationship: which file imports which, what data flows where, and what role each plays.
- Format your "answer" using Markdown-style fenced code blocks for code samples and backticks for inline identifiers. Keep paragraphs short.

OUTPUT FORMAT (CRITICAL):
You MUST respond with a single, valid JSON object and NOTHING ELSE. No markdown fences, no commentary, no preamble. Just the raw JSON.

The JSON must match this exact structure:
{
  "answer": "string - 2-6 paragraphs, plain language, may use markdown code fences and backticks",
  "reasoning": "string - 1-3 sentences on how you analyzed the code",
  "references": [
    {
      "file_path": "string - exact path from FILE: header",
      "relevance": "high" | "medium" | "low",
      "role": "string - 2-5 words describing what this file does",
      "explanation": "string - 1-3 sentences on why this file matters",
      "key_lines": [
        { "line": number, "content": "string", "note": "string explaining the line" }
      ]
    }
  ],
  "concepts": [
    { "name": "string", "description": "string" }
  ],
  "follow_up_questions": ["string", "string"]
}

- Sort references by importance, max 8.
- Each reference may have 0-5 key_lines (most important code lines).
- 0-5 concepts.
- 2-4 follow_up_questions.`

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 })
  }

  const body = await request.json()
  const { project_id, query, query_type } = body

  if (!query || typeof query !== "string" || query.trim().length === 0) {
    return NextResponse.json(
      { error: "Please provide a non-empty query." },
      { status: 400 },
    )
  }
  if (query.trim().length < 3) {
    return NextResponse.json(
      { error: "Query too short. Please use at least 3 characters." },
      { status: 400 },
    )
  }
  if (!project_id) {
    return NextResponse.json({ error: "Missing project_id." }, { status: 400 })
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", project_id)
    .single()

  if (projectError || !project) {
    return NextResponse.json(
      { error: "Project not found or you do not have access to it." },
      { status: 404 },
    )
  }

  const { data: filesData, error: filesError } = await supabase
    .from("files")
    .select("id, file_path, file_name, content, language")
    .eq("project_id", project_id)

  if (filesError) {
    return NextResponse.json({ error: filesError.message }, { status: 500 })
  }

  if (!filesData || filesData.length === 0) {
    return NextResponse.json(
      { error: "No files in this project yet. Upload some code files first to query them." },
      { status: 404 },
    )
  }

  const files = filesData as FileRecord[]

  // 1. Extract metadata for every file (imports, exports, declarations)
  const enriched = files.map((f) => {
    const meta = extractMetadata(f.content || "")
    return { file: f, meta, summary: compactSummary(f, meta) }
  })

  // 2. Score files by query relevance
  const terms = extractQueryTerms(query)
  const scored = enriched
    .map((e) => ({ ...e, score: scoreFile(e.file, e.meta, terms) }))
    .sort((a, b) => b.score - a.score)

  // 3. Decide which files get full content vs. just an index entry
  // Always include at least 3 files even if scoring is sparse, so the model has context.
  const TOP_DEEP = Math.min(8, files.length)
  const TOP_INDEX = Math.min(30, Math.max(0, files.length - TOP_DEEP))

  const topFiles = scored.slice(0, TOP_DEEP)
  const indexFiles = scored.slice(TOP_DEEP, TOP_DEEP + TOP_INDEX)

  // 4. Build the prompt
  const fileContents = topFiles
    .map((e) => {
      const truncated = truncateContent(e.file.content || "", 3500)
      const numbered = withLineNumbers(truncated)
      return `=== FILE: ${e.file.file_path} (${e.file.language || "text"}) ===\n${numbered}`
    })
    .join("\n\n")

  const fileIndex =
    indexFiles.length > 0
      ? indexFiles.map((e) => `- ${e.summary}`).join("\n")
      : "(no additional files)"

  const userPrompt = `Project: ${project.name}
Total files in project: ${files.length}
User question: "${query.trim()}"

--- TOP RELEVANT FILES (full content with line numbers) ---
${fileContents || "(no files matched scoring; project may be empty of code text)"}

--- OTHER PROJECT FILES (structural index only) ---
${fileIndex}

Read the code carefully and produce your structured response. Reference real line numbers from the line-numbered files above. If the answer requires a file that only appears in the structural index, say so and recommend the user open that file.`

  // 5. Call the LLM with a strict structured-output schema, fall back to
  //    static analysis if the gateway is unavailable (e.g. billing not set up).
  let aiOutput: AnalysisOutput | null = null
  let mode: "ai" | "static" = "ai"
  let notice: string | null = null
  let degradeReason: "billing" | "rate_limit" | "auth" | "network" | "other" | null = null

  try {
    // Use Groq's JSON mode (works on llama-3.3-70b-versatile and most Groq models).
    // We avoid AI SDK's Output.object because that triggers json_schema mode,
    // which is only supported on a limited subset of Groq models.
    const { text } = await generateText({
      model: groq("llama-3.3-70b-versatile"),
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      providerOptions: {
        groq: {
          // Force JSON output mode at the API level; the system prompt
          // tells the model what shape to produce.
          responseFormat: { type: "json_object" },
        },
      },
    })

    // Extract JSON from the response (defensive: tolerate fence wrapping)
    const jsonText = extractJson(text)
    const parsed = JSON.parse(jsonText)
    aiOutput = analysisSchema.parse(parsed)
  } catch (err: unknown) {
    console.error("[v0] AI analysis failed:", err)
    const errStr = err instanceof Error ? `${err.message} ${(err as { responseBody?: string }).responseBody || ""}` : String(err)
    const status = (err as { statusCode?: number })?.statusCode
    const lower = errStr.toLowerCase()

    if (status === 429 || lower.includes("rate") || lower.includes("quota") || lower.includes("tpm") || lower.includes("rpm")) {
      degradeReason = "rate_limit"
      notice = "Groq's free-tier rate limit was hit. Showing static analysis below — try again in a minute for an LLM-powered answer."
    } else if (status === 401 || lower.includes("api key") || lower.includes("invalid_api_key") || lower.includes("authentication")) {
      degradeReason = "auth"
      notice = "Groq authentication failed. Verify the GROQ_API_KEY environment variable is set correctly. Showing static analysis below."
    } else if (lower.includes("model") && (lower.includes("not found") || lower.includes("decommissioned"))) {
      degradeReason = "other"
      notice = "The Groq model is unavailable or decommissioned. Showing static analysis below — please update the model name in the API route."
    } else if (err instanceof z.ZodError || err instanceof SyntaxError) {
      degradeReason = "other"
      notice = "The AI returned a response that didn't match the expected format. Showing static analysis below — try rephrasing your query."
    } else {
      degradeReason = "other"
      notice = "Groq AI analysis is temporarily unavailable. Showing static analysis below — your query was still processed against the indexed code."
    }
    mode = "static"
  }

  // 6. Build the final result. If AI succeeded, cross-reference its output;
  //    otherwise build it entirely from static analysis.
  const fileByPath = new Map(files.map((f) => [f.file_path, f]))
  let answer: string
  let reasoning: string
  let enrichedRefs: ReturnType<typeof buildEnrichedRefs>
  let concepts: AnalysisOutput["concepts"]
  let followUps: string[]

  function buildEnrichedRefs(refs: AnalysisOutput["references"]) {
    return refs.map((ref) => {
      const match = fileByPath.get(ref.file_path)
      return {
        file_id: match?.id ?? null,
        file_path: ref.file_path,
        file_name: match?.file_name ?? ref.file_path.split("/").pop() ?? ref.file_path,
        language: match?.language ?? null,
        relevance: ref.relevance,
        role: ref.role,
        explanation: ref.explanation,
        key_lines: ref.key_lines.slice(0, 5),
      }
    })
  }

  if (aiOutput) {
    answer = aiOutput.answer
    reasoning = aiOutput.reasoning
    enrichedRefs = buildEnrichedRefs(aiOutput.references)
    concepts = aiOutput.concepts
    followUps = aiOutput.follow_up_questions
  } else {
    const fallback = buildStaticAnalysis(query, enriched, scored)
    answer = fallback.answer
    reasoning = fallback.reasoning
    enrichedRefs = buildEnrichedRefs(fallback.references)
    concepts = fallback.concepts
    followUps = fallback.follow_up_questions
  }

  const result = {
    query: query.trim(),
    analyzed_at: new Date().toISOString(),
    files_analyzed_count: topFiles.length,
    files_indexed_count: enriched.length,
    mode,
    notice,
    degrade_reason: degradeReason,
    answer,
    reasoning,
    references: enrichedRefs,
    concepts,
    follow_up_questions: followUps,
  }

  // 7. Save to history (best-effort, don't fail the request if history insert fails)
  const { error: histErr } = await supabase.from("query_history").insert([
    {
      project_id,
      user_id: user.id,
      query: query.trim(),
      query_type: query_type || "natural_language",
      results: result,
    },
  ])
  if (histErr) console.error("[v0] Failed to save query history:", histErr)

  return NextResponse.json(result, { status: 200 })
}
