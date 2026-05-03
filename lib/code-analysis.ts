// Lightweight static code analysis used to pre-filter files before sending
// them to the LLM for deep semantic analysis. Keeps prompts compact and
// focuses model attention on the most relevant files for any given question.

export interface FileRecord {
  id: string
  file_path: string
  file_name: string
  content: string | null
  language: string | null
}

export interface FileMetadata {
  imports: string[]
  exports: string[]
  declarations: string[]
  totalLines: number
}

export interface EnrichedFile {
  file: FileRecord
  meta: FileMetadata
  summary: string
}

export interface ScoredFile extends EnrichedFile {
  score: number
}

const STOP_WORDS = new Set([
  "the","a","an","is","are","was","were","in","on","at","to","for","of","with","by",
  "from","where","what","how","why","when","who","me","my","i","we","you","this","that",
  "these","those","and","or","but","show","find","get","list","all","do","does","any",
  "some","please","code","file","files","function","functions","tell","explain","about",
  "can","could","would","should","there","here","it","its","not","no","yes",
])

// Extract structural metadata from a file via lightweight regex parsing.
// Works across JS/TS/Python/Go/Rust/Java/C-family for the common patterns.
export function extractMetadata(content: string): FileMetadata {
  const imports = new Set<string>()
  const exports = new Set<string>()
  const declarations = new Set<string>()

  // JS/TS imports: import ... from "x"; import("x"); require("x")
  const importRe = /(?:import\s+[^'"]*?from\s*|import\s*\(\s*|require\s*\(\s*|from\s+)['"]([^'"\n]+)['"]/g
  let m: RegExpExecArray | null
  while ((m = importRe.exec(content)) !== null) {
    if (m[1]) imports.add(m[1])
  }
  // Python imports: import x / from x import y
  const pyImportRe = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm
  while ((m = pyImportRe.exec(content)) !== null) {
    const mod = m[1] ?? m[2]
    if (mod) imports.add(mod)
  }
  // Go imports
  const goImportRe = /import\s+"([^"]+)"/g
  while ((m = goImportRe.exec(content)) !== null) {
    if (m[1]) imports.add(m[1])
  }

  // Named exports (TS/JS)
  const exportRe = /export\s+(?:async\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/g
  while ((m = exportRe.exec(content)) !== null) {
    if (m[1]) exports.add(m[1])
  }
  // export { foo, bar as baz }
  const exportListRe = /export\s*\{([^}]+)\}/g
  while ((m = exportListRe.exec(content)) !== null) {
    for (const piece of m[1].split(",")) {
      const clean = piece.trim().split(/\s+as\s+/)[0].trim()
      if (clean && /^\w+$/.test(clean)) exports.add(clean)
    }
  }
  if (/export\s+default/.test(content)) exports.add("default")

  // Top-level declarations across languages
  const declRe = /^\s*(?:export\s+)?(?:public\s+|private\s+|static\s+|async\s+|pub\s+)?(?:function|class|interface|type|enum|const|let|var|def|fn|func|struct|trait)\s+(\w+)/gm
  while ((m = declRe.exec(content)) !== null) {
    if (m[1]) declarations.add(m[1])
  }

  return {
    imports: Array.from(imports),
    exports: Array.from(exports),
    declarations: Array.from(declarations),
    totalLines: content ? content.split("\n").length : 0,
  }
}

// Build a single-line, model-friendly description of a file's structure.
export function compactSummary(file: FileRecord, meta: FileMetadata): string {
  const parts: string[] = []
  parts.push(`${file.file_path} [${file.language || "text"}, ${meta.totalLines}L]`)
  if (meta.exports.length > 0) {
    parts.push(`exports: ${meta.exports.slice(0, 6).join(", ")}${meta.exports.length > 6 ? ", ..." : ""}`)
  }
  if (meta.declarations.length > 0) {
    const novel = meta.declarations.filter((d) => !meta.exports.includes(d)).slice(0, 6)
    if (novel.length > 0) parts.push(`defines: ${novel.join(", ")}`)
  }
  if (meta.imports.length > 0) {
    parts.push(`imports: ${meta.imports.slice(0, 4).join(", ")}${meta.imports.length > 4 ? ", ..." : ""}`)
  }
  return parts.join(" | ")
}

export function extractQueryTerms(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
}

// Score a file by how relevant it likely is to the query.
// Path/export/declaration matches weigh more than raw content matches.
export function scoreFile(file: FileRecord, meta: FileMetadata, terms: string[]): number {
  if (terms.length === 0) return 0
  let score = 0
  const path = file.file_path.toLowerCase()
  const exportsLower = meta.exports.map((e) => e.toLowerCase())
  const declsLower = meta.declarations.map((d) => d.toLowerCase())
  const importsLower = meta.imports.map((i) => i.toLowerCase())
  const content = (file.content || "").toLowerCase()

  for (const term of terms) {
    const safe = term.replace(/[^\w]/g, "")
    if (!safe) continue
    if (path.includes(term)) score += 6
    if (exportsLower.some((e) => e.includes(term))) score += 5
    if (declsLower.some((d) => d.includes(term))) score += 4
    if (importsLower.some((i) => i.includes(term))) score += 2
    const re = new RegExp(`\\b${safe}\\b`, "g")
    const occurrences = (content.match(re) || []).length
    score += Math.min(occurrences, 12)
  }

  // Penalize huge files slightly (they're rarely the focused answer)
  if (meta.totalLines > 600) score *= 0.85
  // Boost smaller, exports-heavy files (typical entry points)
  if (meta.totalLines > 0 && meta.totalLines < 200 && meta.exports.length > 0) score *= 1.08

  return score
}

// Truncate file content for the prompt without losing top-of-file context.
// Keeps head and tail to preserve imports + key body.
export function truncateContent(content: string, maxChars = 3500): string {
  if (!content) return ""
  if (content.length <= maxChars) return content
  const head = content.slice(0, Math.floor(maxChars * 0.65))
  const tail = content.slice(-Math.floor(maxChars * 0.3))
  return `${head}\n\n/* ... ${content.length - maxChars} chars truncated ... */\n\n${tail}`
}

// Number a content block with line numbers (so the model can refer to them).
export function withLineNumbers(content: string): string {
  return content
    .split("\n")
    .map((line, i) => `${String(i + 1).padStart(4, " ")}  ${line}`)
    .join("\n")
}

// ---------- Static-analysis fallback (used when the LLM is unavailable) ----------

export interface StaticReference {
  file_path: string
  relevance: "high" | "medium" | "low"
  role: string
  explanation: string
  key_lines: { line: number; content: string; note: string }[]
}

export interface StaticAnalysisResult {
  answer: string
  reasoning: string
  references: StaticReference[]
  concepts: { name: string; description: string }[]
  follow_up_questions: string[]
}

// Heuristic role inference from path + metadata
function inferRole(file: FileRecord, meta: FileMetadata): string {
  const p = file.file_path.toLowerCase()
  if (/\b(route|page|layout)\.(t|j)sx?$/.test(p)) {
    if (p.includes("/api/")) return "API route handler"
    if (p.endsWith("layout.tsx") || p.endsWith("layout.jsx")) return "Layout component"
    return "Page component"
  }
  if (p.includes("/components/")) return "UI component"
  if (p.includes("/hooks/") || /\buse[A-Z]/.test(meta.exports.join(","))) return "React hook"
  if (p.includes("/lib/") || p.includes("/utils/")) return "Utility module"
  if (p.includes("/middleware") || p.endsWith("middleware.ts")) return "Middleware"
  if (p.includes("/supabase/") || meta.imports.some((i) => i.includes("supabase"))) return "Database client"
  if (p.includes("/auth/")) return "Auth module"
  if (p.endsWith(".css")) return "Stylesheet"
  if (p.endsWith(".sql")) return "SQL script"
  if (/test|spec/.test(p)) return "Test file"
  if (meta.exports.includes("default")) return "Module entry"
  return "Source file"
}

// Find lines containing query terms; return up to `limit` with a short note
function findKeyLines(
  content: string,
  terms: string[],
  limit = 5,
): { line: number; content: string; note: string }[] {
  if (!content) return []
  const lines = content.split("\n")
  const hits: { line: number; content: string; note: string; weight: number }[] = []
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase()
    let weight = 0
    const matchedTerms: string[] = []
    for (const t of terms) {
      const safe = t.replace(/[^\w]/g, "")
      if (!safe) continue
      const re = new RegExp(`\\b${safe}\\b`, "i")
      if (re.test(lower)) {
        weight += 1
        matchedTerms.push(t)
      }
    }
    if (weight > 0) {
      const trimmed = lines[i].trim().slice(0, 200)
      if (!trimmed) continue
      let note = `Mentions ${matchedTerms.slice(0, 3).join(", ")}.`
      if (/^import\b/.test(trimmed)) note = `Imports a related dependency.`
      else if (/^(export\s+)?(async\s+)?(function|const|let|var|class)\b/.test(trimmed))
        note = `Defines ${matchedTerms[0] ?? "a"} symbol referenced by your query.`
      else if (/return\b/.test(trimmed)) note = `Returns a value involving ${matchedTerms[0] ?? "the topic"}.`
      hits.push({ line: i + 1, content: trimmed, note, weight })
    }
  }
  hits.sort((a, b) => b.weight - a.weight || a.line - b.line)
  return hits.slice(0, limit).map(({ weight: _w, ...rest }) => rest)
}

function bucketRelevance(score: number, top: number): "high" | "medium" | "low" {
  if (top <= 0) return "low"
  const ratio = score / top
  if (ratio >= 0.7) return "high"
  if (ratio >= 0.35) return "medium"
  return "low"
}

// Identify well-known concepts from the imports across analyzed files
function detectConcepts(files: EnrichedFile[]): { name: string; description: string }[] {
  const allImports = new Set<string>()
  for (const f of files) for (const i of f.meta.imports) allImports.add(i.toLowerCase())

  const found: { name: string; description: string }[] = []
  const has = (s: string) => Array.from(allImports).some((i) => i.includes(s))

  if (has("supabase")) found.push({ name: "Supabase", description: "Database, auth, and storage are powered by Supabase clients." })
  if (has("next/")) found.push({ name: "Next.js App Router", description: "Routing, layouts, and server components follow Next.js conventions." })
  if (has("react") && !has("react-dom")) found.push({ name: "React", description: "UI is built with React components and hooks." })
  if (has("zod")) found.push({ name: "Zod validation", description: "Inputs are validated with Zod schemas." })
  if (has("ai") || has("@ai-sdk")) found.push({ name: "AI SDK", description: "LLM calls are made through the Vercel AI SDK." })
  if (has("tailwind") || has("clsx") || has("tailwind-merge")) found.push({ name: "Tailwind utilities", description: "Styling uses Tailwind classes composed via cn/clsx helpers." })
  if (has("lucide-react")) found.push({ name: "Lucide icons", description: "Icons come from lucide-react." })

  return found.slice(0, 5)
}

// Build a complete fallback analysis result from static metadata only.
export function buildStaticAnalysis(
  query: string,
  enriched: EnrichedFile[],
  scored: ScoredFile[],
): StaticAnalysisResult {
  const terms = extractQueryTerms(query)
  const top = scored[0]?.score ?? 0
  const matched = scored.filter((s) => s.score > 0).slice(0, 8)

  const references: StaticReference[] = matched.map((s) => ({
    file_path: s.file.file_path,
    relevance: bucketRelevance(s.score, top),
    role: inferRole(s.file, s.meta),
    explanation:
      `${s.file.file_name} (${s.meta.totalLines} lines) ` +
      (s.meta.exports.length > 0 ? `exports ${s.meta.exports.slice(0, 4).join(", ")}` : "has no named exports") +
      (s.meta.imports.length > 0 ? `, depending on ${s.meta.imports.slice(0, 3).join(", ")}.` : ".") +
      ` Selected because path/exports/content match your query terms.`,
    key_lines: findKeyLines(s.file.content || "", terms, 5),
  }))

  // Build prose answer
  let answer: string
  if (matched.length === 0) {
    answer =
      `Static analysis could not find any files that mention the terms in your query (${terms.join(", ") || "(none extracted)"}). ` +
      `The project has ${enriched.length} file${enriched.length === 1 ? "" : "s"} indexed, but none of them contain those tokens in their path, exports, declarations, or content. ` +
      `Try rephrasing the query with terms that appear in your codebase, or upload the relevant files.`
  } else {
    const lead = matched[0]
    const others = matched.slice(1, 4)
    const fileList = matched.map((m) => `\`${m.file.file_path}\``).join(", ")
    answer =
      `Based on a structural scan of ${enriched.length} file${enriched.length === 1 ? "" : "s"}, the most relevant code for your question lives in ${fileList}. ` +
      `\`${lead.file.file_path}\` (${inferRole(lead.file, lead.meta)}) is the strongest match — it ` +
      (lead.meta.exports.length > 0
        ? `exports \`${lead.meta.exports.slice(0, 3).join("`, `")}\``
        : "has no named exports") +
      (lead.meta.imports.length > 0 ? ` and imports from \`${lead.meta.imports.slice(0, 3).join("`, `")}\`. ` : ". ") +
      (others.length > 0
        ? `Supporting files include ${others.map((o) => `\`${o.file.file_path}\` (${inferRole(o.file, o.meta)})`).join(", ")}. `
        : "") +
      `Open the references below to read the highlighted lines in context.`
  }

  const reasoning =
    `LLM analysis was unavailable, so the agent fell back to static analysis: it parsed imports, exports, and top-level declarations from every file, ` +
    `scored them against your query terms (${terms.join(", ") || "(none)"}), and surfaced the strongest matches with the lines that contain those terms.`

  const followUps: string[] = []
  if (matched.length > 0) {
    followUps.push(`Show how ${matched[0].file.file_name} is used elsewhere`)
    if (matched[0].meta.exports.length > 0)
      followUps.push(`Explain the ${matched[0].meta.exports[0]} export`)
  }
  followUps.push("List the main API endpoints in this project")
  followUps.push("What does this codebase do at a high level?")

  return {
    answer,
    reasoning,
    references,
    concepts: detectConcepts(enriched),
    follow_up_questions: followUps.slice(0, 4),
  }
}
