"use client"

import { useState, useEffect, useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { FileCode2 } from "lucide-react"
import { tokenizeByLines } from "@/lib/syntax-highlight"
import { HighlightedLine } from "@/components/HighlightedLine"

interface CodeViewerProps {
  projectId: string
  fileId: string
  fileName?: string
}

interface File {
  id: string
  file_name: string
  file_path?: string
  content: string
  language?: string
  lines_of_code?: number
}

export default function CodeViewer({ projectId, fileId, fileName }: CodeViewerProps) {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadFile()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, fileId])

  async function loadFile() {
    setLoading(true)
    try {
      const response = await fetch(`/api/projects/${projectId}/files/${fileId}`)
      if (response.ok) {
        const data = await response.json()
        setFile(data)
      }
    } catch (error) {
      console.error("[v0] Failed to load file:", error)
    } finally {
      setLoading(false)
    }
  }

  const lineTokens = useMemo(() => {
    if (!file?.content) return []
    return tokenizeByLines(file.content, file.language)
  }, [file?.content, file?.language])

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="border-b border-border px-4 py-3 bg-muted/40 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="h-4 w-4 text-primary shrink-0" />
            <h3 className="font-mono text-sm font-semibold truncate">
              {fileName || file?.file_name || "File"}
            </h3>
          </div>
          {file?.language && (
            <Badge variant="outline" className="text-xs shrink-0 font-mono">
              {file.language}
            </Badge>
          )}
        </div>
        {file && (
          <p className="text-xs text-muted-foreground mt-1">
            {file.lines_of_code ?? lineTokens.length} lines
          </p>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-background">
        {loading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm p-6">
            Loading file...
          </div>
        ) : file ? (
          <div className="font-mono text-xs sm:text-sm">
            <table className="border-collapse w-full">
              <tbody>
                {lineTokens.map((tokens, idx) => (
                  <tr key={idx} className="hover:bg-muted/30 group">
                    <td className="select-none text-right pr-4 pl-3 text-muted-foreground/50 group-hover:text-muted-foreground tabular-nums w-12 align-top sticky left-0 bg-background border-r border-border/40">
                      {idx + 1}
                    </td>
                    <td className="pl-3 pr-4 whitespace-pre py-0 leading-5">
                      <HighlightedLine tokens={tokens} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm p-6">
            File not found
          </div>
        )}
      </div>
    </div>
  )
}
