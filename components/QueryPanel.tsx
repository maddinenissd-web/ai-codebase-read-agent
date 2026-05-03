"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import {
  AlertCircle,
  Search,
  FileCode2,
  Sparkles,
  Check,
  Copy,
  CheckCircle2,
  CircleDot,
  Circle,
  Brain,
  ListChecks,
  Lightbulb,
  ArrowRight,
  Info,
  Cog,
} from "lucide-react"
import { tokenize } from "@/lib/syntax-highlight"
import { HighlightedLine } from "@/components/HighlightedLine"

interface QueryPanelProps {
  projectId: string
}

interface KeyLine {
  line: number
  content: string
  note: string
}

interface Reference {
  file_id: string | null
  file_path: string
  file_name: string
  language: string | null
  relevance: "high" | "medium" | "low"
  role: string
  explanation: string
  key_lines: KeyLine[]
}

interface Concept {
  name: string
  description: string
}

interface AnalysisResult {
  query: string
  analyzed_at: string
  files_analyzed_count: number
  files_indexed_count: number
  mode?: "ai" | "static"
  notice?: string | null
  degrade_reason?: "billing" | "rate_limit" | "auth" | "network" | "other" | null
  answer: string
  reasoning: string
  references: Reference[]
  concepts: Concept[]
  follow_up_questions: string[]
}

const SUGGESTIONS = [
  "What does this codebase do?",
  "How is authentication handled?",
  "Where is the database query logic?",
  "Explain how file uploads work",
  "What are the main API endpoints?",
]

function relevanceMeta(rel: Reference["relevance"]) {
  if (rel === "high")
    return {
      label: "High",
      icon: CheckCircle2,
      className: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
      bar: "bg-emerald-500",
      width: "100%",
    }
  if (rel === "medium")
    return {
      label: "Medium",
      icon: CircleDot,
      className: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
      bar: "bg-amber-500",
      width: "60%",
    }
  return {
    label: "Low",
    icon: Circle,
    className: "text-muted-foreground bg-muted",
    bar: "bg-muted-foreground/40",
    width: "30%",
  }
}

export default function QueryPanel({ projectId }: QueryPanelProps) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<AnalysisResult[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  async function handleQuery(submittedQuery?: string) {
    const q = (submittedQuery ?? query).trim()
    if (!q) return

    setLoading(true)
    setError(null)
    setResults(null)

    try {
      const response = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          query: q,
          query_type: "natural_language",
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || "Query failed. Please try again.")
        return
      }

      setResults(data as AnalysisResult)
      setQuery(q)
      setHistory((prev) => [data, ...prev.filter((h) => h.query !== data.query).slice(0, 4)])
    } catch (err) {
      console.error("[v0] Query failed:", err)
      setError("Network error. Please check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1500)
    } catch (err) {
      console.error("[v0] Copy failed:", err)
    }
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Ask the Code Agent
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Ask anything about your codebase..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleQuery()}
              disabled={loading}
              className="pl-8 text-sm"
            />
          </div>
          <Button onClick={() => handleQuery()} disabled={!query.trim() || loading} size="sm">
            {loading ? <Spinner className="h-4 w-4" /> : "Ask"}
          </Button>
        </div>

        {!results && !error && !loading && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            <span className="text-xs text-muted-foreground self-center mr-1">Try:</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => handleQuery(s)}
                className="text-xs px-2 py-1 rounded-md bg-muted hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4 flex items-center gap-3">
            <Spinner className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Reading your code...</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                The agent is analyzing files, dependencies, and structure to answer your question.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {error && !loading && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-destructive">Query error</p>
              <p className="text-sm text-foreground/80 mt-1 break-words">{error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {results && !loading && (
        <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="pb-3 shrink-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-base flex items-center gap-2">
                {results.mode === "static" ? (
                  <>
                    <Cog className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Static Analysis
                  </>
                ) : (
                  <>
                    <Brain className="h-4 w-4 text-primary" />
                    Agent Answer
                  </>
                )}
              </CardTitle>
              <div className="flex items-center gap-2">
                {results.mode === "static" && (
                  <Badge
                    variant="outline"
                    className="text-xs border-amber-500/40 text-amber-700 dark:text-amber-400"
                  >
                    LLM unavailable
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs">
                  {results.files_analyzed_count} of {results.files_indexed_count} files analyzed
                </Badge>
              </div>
            </div>
            <p className="text-xs text-muted-foreground italic mt-1 break-words">
              &ldquo;{results.query}&rdquo;
            </p>
          </CardHeader>
          <ScrollArea className="flex-1 min-h-0">
            <CardContent className="space-y-4 pt-0">
              {results.notice && (
                <FallbackNotice
                  notice={results.notice}
                  reason={results.degrade_reason ?? null}
                />
              )}

              <AnswerBlock answer={results.answer} onCopy={copyText} copiedKey={copiedKey} />

              {results.reasoning && (
                <Accordion type="single" collapsible className="rounded-md border border-border/60 bg-muted/30 px-3">
                  <AccordionItem value="reasoning" className="border-0">
                    <AccordionTrigger className="py-2 text-xs hover:no-underline">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Brain className="h-3.5 w-3.5" />
                        How the agent analyzed this
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-3 text-xs leading-relaxed text-foreground/80">
                      {results.reasoning}
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}

              {results.references.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <FileCode2 className="h-3.5 w-3.5" />
                    Code references ({results.references.length})
                  </div>
                  <div className="space-y-3">
                    {results.references.map((ref, idx) => (
                      <ReferenceCard
                        key={`${ref.file_path}-${idx}`}
                        reference={ref}
                        copiedKey={copiedKey}
                        onCopy={copyText}
                      />
                    ))}
                  </div>
                </div>
              )}

              {results.concepts.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Lightbulb className="h-3.5 w-3.5" />
                    Key concepts
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.concepts.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-md border border-border bg-muted/30 px-3 py-2"
                      >
                        <p className="text-sm font-medium text-foreground">{c.name}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                          {c.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {results.follow_up_questions.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <ListChecks className="h-3.5 w-3.5" />
                    Try next
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {results.follow_up_questions.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleQuery(q)}
                        className="text-left text-sm px-3 py-2 rounded-md border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-colors flex items-center justify-between gap-2 group"
                      >
                        <span className="flex-1 break-words">{q}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </ScrollArea>
        </Card>
      )}

      {!results && !error && !loading && history.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recent Queries</CardTitle>
          </CardHeader>
          <ScrollArea className="max-h-48">
            <CardContent className="space-y-1 pt-0">
              {history.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setQuery(item.query)
                    setResults(item)
                  }}
                  className="w-full text-left px-3 py-2 rounded hover:bg-accent text-sm truncate transition-colors"
                >
                  {item.query}
                </button>
              ))}
            </CardContent>
          </ScrollArea>
        </Card>
      )}
    </div>
  )
}

// Renders the AI's "answer" string. Supports fenced ```lang ... ``` code blocks
// and inline `code` spans using a tiny parser; everything else is paragraphs.
function AnswerBlock({
  answer,
  onCopy,
  copiedKey,
}: {
  answer: string
  onCopy: (k: string, t: string) => void
  copiedKey: string | null
}) {
  const blocks = useMemo(() => parseAnswer(answer), [answer])

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
      {blocks.map((b, i) => {
        if (b.kind === "code") {
          const key = `answer-code-${i}`
          const tokens = b.lines.map((line) => tokenize(line, b.lang))
          return (
            <div
              key={i}
              className="rounded-md border border-border bg-background overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-muted/40 border-b border-border">
                <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                  {b.lang || "code"}
                </span>
                <button
                  type="button"
                  onClick={() => onCopy(key, b.lines.join("\n"))}
                  className="inline-flex items-center justify-center h-5 w-5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                  title="Copy code"
                  aria-label="Copy code"
                >
                  {copiedKey === key ? (
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
              <pre className="text-xs font-mono p-2.5 overflow-x-auto leading-5">
                {tokens.map((t, idx) => (
                  <div key={idx} className="whitespace-pre">
                    <HighlightedLine tokens={t} />
                  </div>
                ))}
              </pre>
            </div>
          )
        }
        return (
          <p key={i} className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap break-words">
            {renderInline(b.text)}
          </p>
        )
      })}
    </div>
  )
}

type AnswerBlockType =
  | { kind: "text"; text: string }
  | { kind: "code"; lang: string | null; lines: string[] }

function parseAnswer(answer: string): AnswerBlockType[] {
  const blocks: AnswerBlockType[] = []
  const lines = answer.split("\n")
  let i = 0
  let buffer: string[] = []

  const flushText = () => {
    const text = buffer.join("\n").trim()
    if (text) blocks.push({ kind: "text", text })
    buffer = []
  }

  while (i < lines.length) {
    const line = lines[i]
    const fenceMatch = line.match(/^```(\w+)?\s*$/)
    if (fenceMatch) {
      flushText()
      const lang = fenceMatch[1] || null
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      blocks.push({ kind: "code", lang, lines: codeLines })
      i++ // skip closing fence
      continue
    }
    buffer.push(line)
    i++
  }
  flushText()
  return blocks
}

// Render `inline code` spans inside paragraphs without a markdown lib.
function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  const regex = /`([^`\n]+)`/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    parts.push(
      <code
        key={`c-${key++}`}
        className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted border border-border text-foreground/90"
      >
        {match[1]}
      </code>,
    )
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex))
  return parts
}

function ReferenceCard({
  reference,
  copiedKey,
  onCopy,
}: {
  reference: Reference
  copiedKey: string | null
  onCopy: (k: string, t: string) => void
}) {
  const meta = relevanceMeta(reference.relevance)
  const RelevanceIcon = meta.icon

  const tokenizedLines = useMemo(
    () =>
      reference.key_lines.map((kl) => ({
        ...kl,
        tokens: tokenize(kl.content, reference.language),
      })),
    [reference.key_lines, reference.language],
  )

  const allText = reference.key_lines.map((kl) => `${kl.line}: ${kl.content}`).join("\n")
  const copyKey = `${reference.file_path}-all`

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-muted/50 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="font-mono text-xs font-medium truncate">{reference.file_path}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {reference.language && (
            <Badge variant="outline" className="text-xs h-5 font-mono">
              {reference.language}
            </Badge>
          )}
          <span
            className={`inline-flex items-center gap-1 text-xs rounded-full px-2 py-0.5 ${meta.className}`}
            title={`Relevance: ${meta.label}`}
          >
            <RelevanceIcon className="h-3 w-3" />
            {meta.label}
          </span>
          {reference.key_lines.length > 0 && (
            <button
              type="button"
              onClick={() => onCopy(copyKey, allText)}
              className="inline-flex items-center justify-center h-6 w-6 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
              title="Copy lines"
              aria-label="Copy lines"
            >
              {copiedKey === copyKey ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      <div className="px-3 py-2 space-y-1 border-b border-border">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-[10px] h-4 font-medium uppercase tracking-wide">
            {reference.role}
          </Badge>
        </div>
        <p className="text-xs text-foreground/85 leading-relaxed">{reference.explanation}</p>
      </div>

      {tokenizedLines.length > 0 && (
        <div className="text-xs font-mono p-2 bg-background/60 max-w-full overflow-x-auto">
          {tokenizedLines.map((kl, i) => (
            <div key={i} className="border-l-2 border-primary/30 pl-2 my-1">
              <div className="flex gap-3 hover:bg-muted/40 px-1 py-0.5 rounded-sm leading-5">
                <span className="text-muted-foreground/60 select-none tabular-nums w-8 text-right shrink-0">
                  {kl.line}
                </span>
                <span className="whitespace-pre break-all">
                  <HighlightedLine tokens={kl.tokens} />
                </span>
              </div>
              {kl.note && (
                <p className="text-[11px] font-sans text-muted-foreground italic ml-11 mt-0.5 leading-snug">
                  {kl.note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Notice banner shown when the LLM is unavailable and the agent fell
// back to static analysis. Surfaces the actionable fix (credit card link
// for billing errors, retry note for rate limits, etc.).
function FallbackNotice({
  notice,
  reason,
}: {
  notice: string
  reason: "billing" | "rate_limit" | "auth" | "network" | "other" | null
}) {
  const isBilling = reason === "billing"
  const ctaUrl = isBilling
    ? "https://vercel.com/d?to=%2F%5Bteam%5D%2F~%2Fai%3Fmodal%3Dadd-credit-card"
    : null
  const cleanedNotice = notice.replace(/https?:\/\/\S+/g, "").trim()

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-lg border border-amber-500/40 bg-amber-500/10 dark:bg-amber-500/5 p-3 flex gap-3"
    >
      <Info className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 space-y-2">
        <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
          {isBilling
            ? "AI analysis disabled — credit card required"
            : reason === "rate_limit"
              ? "AI analysis rate-limited"
              : reason === "auth"
                ? "AI Gateway authentication failed"
                : "AI analysis unavailable"}
        </p>
        <p className="text-xs leading-relaxed text-amber-900/85 dark:text-amber-200/85 break-words">
          {cleanedNotice}
        </p>
        {ctaUrl && (
          <a
            href={ctaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 hover:underline"
          >
            Add a credit card to Vercel
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  )
}
