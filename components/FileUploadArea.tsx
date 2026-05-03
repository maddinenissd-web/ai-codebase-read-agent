'use client'

import { useRef, useState } from 'react'
import { Upload, X, CheckCircle2, AlertCircle, FileCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

interface UploadAreaProps {
  projectId: string
  onFilesUploaded: () => void
}

interface UploadStatus {
  name: string
  status: 'pending' | 'uploading' | 'success' | 'error'
  error?: string
}

const ALLOWED_EXTENSIONS = [
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs',
  'py', 'go', 'rs', 'java', 'kt', 'scala',
  'cs', 'cpp', 'cc', 'cxx', 'c', 'h', 'hpp',
  'rb', 'php', 'swift', 'm',
  'sql', 'json', 'xml', 'yaml', 'yml', 'toml',
  'html', 'css', 'scss', 'sass', 'less',
  'sh', 'bash', 'zsh', 'fish',
  'md', 'mdx', 'txt', 'env',
  'vue', 'svelte', 'astro',
  'dockerfile', 'gitignore', 'editorconfig',
]

const LANGUAGE_MAP: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  py: 'python', go: 'go', rs: 'rust', java: 'java', kt: 'kotlin',
  cs: 'csharp', cpp: 'cpp', c: 'c', rb: 'ruby', php: 'php',
  swift: 'swift', sql: 'sql', json: 'json', xml: 'xml',
  yaml: 'yaml', yml: 'yaml', toml: 'toml',
  html: 'html', css: 'css', scss: 'scss', sass: 'sass',
  sh: 'bash', bash: 'bash', md: 'markdown', mdx: 'markdown',
  vue: 'vue', svelte: 'svelte',
}

export default function FileUploadArea({ projectId, onFilesUploaded }: UploadAreaProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [statuses, setStatuses] = useState<UploadStatus[]>([])

  function getExtension(filename: string): string {
    const parts = filename.split('.')
    return parts.length > 1 ? parts.pop()!.toLowerCase() : filename.toLowerCase()
  }

  function isAllowedFile(filename: string): boolean {
    const ext = getExtension(filename)
    return ALLOWED_EXTENSIONS.includes(ext)
  }

  function getLanguage(filename: string): string {
    return LANGUAGE_MAP[getExtension(filename)] || 'text'
  }

  async function uploadFiles(files: FileList | File[]) {
    const fileArray = Array.from(files)
    const validFiles = fileArray.filter((f) => isAllowedFile(f.name))

    if (validFiles.length === 0) {
      setStatuses([{ name: 'No supported files found', status: 'error', error: 'Please upload code files' }])
      return
    }

    setUploading(true)
    const initial: UploadStatus[] = validFiles.map((f) => ({ name: f.name, status: 'pending' }))
    setStatuses(initial)

    let successCount = 0

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i]
      setStatuses((prev) => prev.map((s, idx) => (idx === i ? { ...s, status: 'uploading' } : s)))

      try {
        const content = await file.text()
        const filePath = (file as any).webkitRelativePath || file.name

        const response = await fetch(`/api/projects/${projectId}/files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file_path: filePath,
            file_name: file.name,
            content,
            language: getLanguage(file.name),
          }),
        })

        if (response.ok) {
          successCount++
          setStatuses((prev) => prev.map((s, idx) => (idx === i ? { ...s, status: 'success' } : s)))
        } else {
          const err = await response.json().catch(() => ({ error: 'Upload failed' }))
          setStatuses((prev) =>
            prev.map((s, idx) => (idx === i ? { ...s, status: 'error', error: err.error } : s))
          )
        }
      } catch (error: any) {
        setStatuses((prev) =>
          prev.map((s, idx) => (idx === i ? { ...s, status: 'error', error: error.message } : s))
        )
      }
    }

    setUploading(false)
    if (successCount > 0) {
      onFilesUploaded()
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      uploadFiles(e.dataTransfer.files)
    }
  }

  const successCount = statuses.filter((s) => s.status === 'success').length
  const errorCount = statuses.filter((s) => s.status === 'error').length

  return (
    <div className="space-y-4">
      <Card
        onClick={() => !uploading && inputRef.current?.click()}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`p-8 text-center cursor-pointer transition-all duration-200 border-2 border-dashed ${
          dragActive
            ? 'border-primary bg-primary/5 scale-[1.01]'
            : 'border-border hover:border-primary/50 hover:bg-accent/30'
        } ${uploading ? 'pointer-events-none opacity-70' : ''}`}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
              dragActive ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
            }`}
          >
            <Upload className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-foreground">
              {dragActive ? 'Drop files to upload' : 'Drag and drop files here'}
            </p>
            <p className="text-sm text-muted-foreground">
              or <span className="text-primary font-medium">click to browse</span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground max-w-md">
            Supports TypeScript, JavaScript, Python, Go, Rust, Java, SQL, and 30+ other languages
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              uploadFiles(e.target.files)
              e.target.value = ''
            }
          }}
          disabled={uploading}
          className="hidden"
        />
      </Card>

      {statuses.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold">
              {uploading
                ? `Uploading ${statuses.length} file${statuses.length > 1 ? 's' : ''}...`
                : `${successCount} uploaded${errorCount > 0 ? `, ${errorCount} failed` : ''}`}
            </p>
            {!uploading && (
              <Button variant="ghost" size="sm" onClick={() => setStatuses([])}>
                <X size={14} className="mr-1" />
                Clear
              </Button>
            )}
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {statuses.map((status, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/40 text-sm"
              >
                {status.status === 'success' && (
                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                )}
                {status.status === 'error' && (
                  <AlertCircle className="h-4 w-4 text-destructive shrink-0" />
                )}
                {status.status === 'uploading' && (
                  <div className="h-4 w-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
                )}
                {status.status === 'pending' && (
                  <FileCode className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span className="truncate flex-1 font-mono text-xs">{status.name}</span>
                {status.error && (
                  <span className="text-xs text-destructive truncate max-w-[200px]">
                    {status.error}
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
