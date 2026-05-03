export type TokenType =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "function"
  | "type"
  | "operator"
  | "punct"
  | "tag"
  | "attr"
  | "plain"

export interface Token {
  type: TokenType
  value: string
}

interface LangConfig {
  lineComment?: string
  blockComment?: [string, string]
  keywords: Set<string>
  builtins?: Set<string>
  literals?: Set<string>
}

const JS_KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while",
  "switch", "case", "break", "continue", "default", "throw", "try", "catch",
  "finally", "new", "this", "super", "class", "extends", "implements",
  "interface", "type", "enum", "import", "export", "from", "as", "async",
  "await", "yield", "static", "public", "private", "protected", "readonly",
  "abstract", "instanceof", "typeof", "in", "of", "do", "delete", "void",
  "namespace", "declare", "module", "package", "satisfies", "keyof", "infer",
  "is", "asserts", "override", "get", "set", "constructor",
])
const JS_BUILTINS = new Set([
  "string", "number", "boolean", "any", "unknown", "never", "object", "Array",
  "Promise", "Map", "Set", "Date", "RegExp", "Error", "JSON", "Math",
  "console", "window", "document", "globalThis", "Buffer", "Symbol",
  "BigInt", "Function", "Object",
])
const JS_LITERALS = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"])

const PY_KEYWORDS = new Set([
  "def", "class", "return", "if", "elif", "else", "for", "while", "break",
  "continue", "pass", "import", "from", "as", "with", "try", "except",
  "finally", "raise", "lambda", "async", "await", "yield", "global",
  "nonlocal", "in", "is", "not", "and", "or", "del", "assert",
])
const PY_BUILTINS = new Set([
  "print", "len", "range", "str", "int", "float", "list", "dict", "set",
  "tuple", "bool", "bytes", "object", "type", "self", "cls", "open",
  "isinstance", "hasattr", "getattr", "setattr", "Exception",
])
const PY_LITERALS = new Set(["True", "False", "None"])

const GO_KEYWORDS = new Set([
  "func", "var", "const", "type", "struct", "interface", "package", "import",
  "return", "if", "else", "for", "switch", "case", "default", "break",
  "continue", "go", "defer", "chan", "select", "range", "map", "fallthrough",
  "goto",
])
const GO_BUILTINS = new Set([
  "string", "int", "int8", "int16", "int32", "int64", "uint", "uint8",
  "uint16", "uint32", "uint64", "float32", "float64", "byte", "rune", "bool",
  "error", "make", "new", "len", "cap", "append", "copy", "delete", "panic",
  "recover",
])
const GO_LITERALS = new Set(["true", "false", "nil", "iota"])

const RUST_KEYWORDS = new Set([
  "fn", "let", "mut", "const", "struct", "enum", "trait", "impl", "pub",
  "mod", "use", "return", "if", "else", "match", "for", "while", "loop",
  "break", "continue", "in", "as", "ref", "where", "async", "await", "dyn",
  "move", "static", "extern", "crate", "type", "unsafe", "box",
])
const RUST_BUILTINS = new Set([
  "String", "str", "i8", "i16", "i32", "i64", "i128", "u8", "u16", "u32",
  "u64", "u128", "f32", "f64", "bool", "char", "Vec", "Option", "Result",
  "Box", "Rc", "Arc", "HashMap", "self", "Self",
])
const RUST_LITERALS = new Set(["true", "false", "None", "Some", "Ok", "Err"])

const JS_LIKE: LangConfig = {
  lineComment: "//",
  blockComment: ["/*", "*/"],
  keywords: JS_KEYWORDS,
  builtins: JS_BUILTINS,
  literals: JS_LITERALS,
}

const LANG_MAP: Record<string, LangConfig> = {
  javascript: JS_LIKE,
  typescript: JS_LIKE,
  js: JS_LIKE,
  ts: JS_LIKE,
  jsx: JS_LIKE,
  tsx: JS_LIKE,
  json: { keywords: new Set(), literals: JS_LITERALS },
  python: {
    lineComment: "#",
    keywords: PY_KEYWORDS,
    builtins: PY_BUILTINS,
    literals: PY_LITERALS,
  },
  py: {
    lineComment: "#",
    keywords: PY_KEYWORDS,
    builtins: PY_BUILTINS,
    literals: PY_LITERALS,
  },
  go: {
    lineComment: "//",
    blockComment: ["/*", "*/"],
    keywords: GO_KEYWORDS,
    builtins: GO_BUILTINS,
    literals: GO_LITERALS,
  },
  rust: {
    lineComment: "//",
    blockComment: ["/*", "*/"],
    keywords: RUST_KEYWORDS,
    builtins: RUST_BUILTINS,
    literals: RUST_LITERALS,
  },
  rs: {
    lineComment: "//",
    blockComment: ["/*", "*/"],
    keywords: RUST_KEYWORDS,
    builtins: RUST_BUILTINS,
    literals: RUST_LITERALS,
  },
  java: JS_LIKE,
  c: JS_LIKE,
  cpp: JS_LIKE,
  csharp: JS_LIKE,
  cs: JS_LIKE,
  php: JS_LIKE,
  ruby: { lineComment: "#", keywords: PY_KEYWORDS, literals: new Set(["true", "false", "nil"]) },
  rb: { lineComment: "#", keywords: PY_KEYWORDS, literals: new Set(["true", "false", "nil"]) },
}

function getConfig(language?: string | null): LangConfig {
  if (!language) return JS_LIKE
  const key = language.toLowerCase()
  return LANG_MAP[key] ?? JS_LIKE
}

const IDENT_START = /[a-zA-Z_$]/
const IDENT_CONT = /[a-zA-Z0-9_$]/
const DIGIT = /[0-9]/
const NUMBER_CONT = /[0-9._eExXbBoOaAfFnL]/
const PUNCT = /[[\](){};,.]/
const OP = /[+\-*/%=<>!&|^~?:]/

export function tokenize(code: string, language?: string | null): Token[] {
  const cfg = getConfig(language)
  const tokens: Token[] = []
  const len = code.length
  let i = 0

  while (i < len) {
    const ch = code[i]

    // Newline as a plain token (preserves line splitting)
    if (ch === "\n") {
      tokens.push({ type: "plain", value: "\n" })
      i++
      continue
    }

    // Whitespace
    if (ch === " " || ch === "\t" || ch === "\r") {
      let j = i
      while (j < len && (code[j] === " " || code[j] === "\t" || code[j] === "\r")) j++
      tokens.push({ type: "plain", value: code.slice(i, j) })
      i = j
      continue
    }

    // Line comment
    if (cfg.lineComment && code.startsWith(cfg.lineComment, i)) {
      let end = code.indexOf("\n", i)
      if (end === -1) end = len
      tokens.push({ type: "comment", value: code.slice(i, end) })
      i = end
      continue
    }

    // Block comment
    if (cfg.blockComment && code.startsWith(cfg.blockComment[0], i)) {
      const closeIdx = code.indexOf(cfg.blockComment[1], i + cfg.blockComment[0].length)
      const stop = closeIdx === -1 ? len : closeIdx + cfg.blockComment[1].length
      tokens.push({ type: "comment", value: code.slice(i, stop) })
      i = stop
      continue
    }

    // String literal (", ', `)
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch
      let j = i + 1
      while (j < len) {
        const c = code[j]
        if (c === "\\") {
          j += 2
          continue
        }
        if (c === quote) {
          j++
          break
        }
        if (c === "\n" && quote !== "`") {
          // unterminated string on a single line — stop at newline
          break
        }
        j++
      }
      tokens.push({ type: "string", value: code.slice(i, j) })
      i = j
      continue
    }

    // Number
    if (DIGIT.test(ch) || (ch === "." && DIGIT.test(code[i + 1] ?? ""))) {
      let j = i + 1
      while (j < len && NUMBER_CONT.test(code[j])) j++
      tokens.push({ type: "number", value: code.slice(i, j) })
      i = j
      continue
    }

    // Identifier
    if (IDENT_START.test(ch)) {
      let j = i + 1
      while (j < len && IDENT_CONT.test(code[j])) j++
      const word = code.slice(i, j)
      let type: TokenType = "plain"
      if (cfg.keywords.has(word)) type = "keyword"
      else if (cfg.literals?.has(word)) type = "number"
      else if (cfg.builtins?.has(word)) type = "type"
      else if (code[j] === "(") type = "function"
      else if (/^[A-Z]/.test(word)) type = "type"
      tokens.push({ type, value: word })
      i = j
      continue
    }

    // Punctuation
    if (PUNCT.test(ch)) {
      tokens.push({ type: "punct", value: ch })
      i++
      continue
    }

    // Operator (greedy)
    if (OP.test(ch)) {
      let j = i + 1
      while (j < len && OP.test(code[j])) j++
      tokens.push({ type: "operator", value: code.slice(i, j) })
      i = j
      continue
    }

    // Fallback
    tokens.push({ type: "plain", value: ch })
    i++
  }

  return tokens
}

/** Split tokens by newline so each line is a Token[] for line-by-line rendering. */
export function tokenizeByLines(code: string, language?: string | null): Token[][] {
  const tokens = tokenize(code, language)
  const lines: Token[][] = [[]]
  for (const tok of tokens) {
    if (tok.value.indexOf("\n") === -1) {
      lines[lines.length - 1].push(tok)
      continue
    }
    const parts = tok.value.split("\n")
    parts.forEach((part, idx) => {
      if (idx > 0) lines.push([])
      if (part.length > 0) {
        lines[lines.length - 1].push({ type: tok.type, value: part })
      }
    })
  }
  return lines
}

/** Tailwind classes per token type. Designed to work in both light and dark modes. */
export const TOKEN_CLASS: Record<TokenType, string> = {
  keyword: "text-violet-600 dark:text-violet-400 font-medium",
  string: "text-emerald-700 dark:text-emerald-400",
  number: "text-amber-600 dark:text-amber-400",
  comment: "text-muted-foreground italic",
  function: "text-sky-600 dark:text-sky-400",
  type: "text-cyan-700 dark:text-cyan-400",
  operator: "text-rose-600 dark:text-rose-400",
  punct: "text-foreground/70",
  tag: "text-pink-600 dark:text-pink-400",
  attr: "text-orange-600 dark:text-orange-400",
  plain: "",
}
