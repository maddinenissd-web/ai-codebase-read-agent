'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface CodeAnalysisProps {
  projectId: string
  fileId: string
}

export default function CodeAnalysis({ projectId, fileId }: CodeAnalysisProps) {
  const [analysis, setAnalysis] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAnalysis()
  }, [projectId, fileId])

  async function loadAnalysis() {
    try {
      const response = await fetch(
        `/api/projects/${projectId}/files/${fileId}?includeAnalysis=true`
      )
      if (response.ok) {
        const file = await response.json()
        // Generate basic analysis
        const lines = file.content.split('\n')
        const imports = lines.filter((l: string) => l.match(/^(import|require|from|use)/))
        const functions = lines.filter((l: string) => l.match(/(function|const|class|def|fn)\s+\w+/))
        const complexity = Math.min(Math.ceil(lines.length / 50), 10)

        setAnalysis({
          lines: lines.length,
          imports: imports.length,
          functions: functions.length,
          complexity,
          language: file.language,
        })
      }
    } catch (error) {
      console.error('[v0] Failed to analyze:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div className="text-sm text-muted-foreground">Analyzing...</div>
  }

  if (!analysis) {
    return null
  }

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="text-lg">Analysis</CardTitle>
        <CardDescription>Code metrics and insights</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Lines of Code</p>
            <p className="text-2xl font-bold">{analysis.lines}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Functions</p>
            <p className="text-2xl font-bold">{analysis.functions}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Imports</p>
            <p className="text-2xl font-bold">{analysis.imports}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Complexity</p>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">{analysis.complexity}</span>
              <Badge variant={analysis.complexity > 7 ? 'destructive' : 'secondary'}>
                {analysis.complexity > 7 ? 'High' : 'Moderate'}
              </Badge>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
