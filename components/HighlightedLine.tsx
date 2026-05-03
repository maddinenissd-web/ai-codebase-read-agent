import type { Token } from "@/lib/syntax-highlight"
import { TOKEN_CLASS } from "@/lib/syntax-highlight"

/**
 * Renders a single tokenized line of code with syntax-highlight colors.
 * Optionally accepts a list of `highlight` strings (case-insensitive) that will
 * be wrapped in a marker for query-result keyword emphasis.
 */
export function HighlightedLine({
  tokens,
  highlight,
}: {
  tokens: Token[]
  highlight?: string[]
}) {
  if (tokens.length === 0) return <>{"\u00A0"}</>

  const matchers =
    highlight && highlight.length > 0
      ? highlight
          .filter((h) => h && h.length >= 2)
          .map((h) => h.toLowerCase())
      : []

  return (
    <>
      {tokens.map((tok, i) => {
        const cls = TOKEN_CLASS[tok.type]
        if (matchers.length === 0) {
          return cls ? (
            <span key={i} className={cls}>
              {tok.value}
            </span>
          ) : (
            <span key={i}>{tok.value}</span>
          )
        }
        return (
          <span key={i} className={cls}>
            {emphasize(tok.value, matchers)}
          </span>
        )
      })}
    </>
  )
}

function emphasize(text: string, matchers: string[]) {
  // Build a single regex that matches any keyword as a whole word
  const pattern = matchers
    .map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")
  if (!pattern) return text
  const re = new RegExp(`(${pattern})`, "gi")
  const parts = text.split(re)
  return parts.map((part, idx) =>
    re.test(part) ? (
      <mark
        key={idx}
        className="bg-yellow-200 text-foreground dark:bg-yellow-500/30 rounded-sm px-0.5"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  )
}
