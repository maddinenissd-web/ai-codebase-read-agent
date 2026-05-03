'use client'

import { useState, useEffect } from 'react'
import { ChevronDown, ChevronRight, File, Folder } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface FileItem {
  id: string
  file_path: string
  file_name: string
  language?: string
}

interface FileTreeNode {
  name: string
  path: string
  type: 'file' | 'folder'
  children?: FileTreeNode[]
  fileId?: string
}

interface Props {
  projectId: string
  onSelectFile: (fileId: string, fileName: string) => void
}

export default function FileTreeBrowser({ projectId, onSelectFile }: Props) {
  const [files, setFiles] = useState<FileItem[]>([])
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadFiles()
  }, [projectId])

  async function loadFiles() {
    try {
      const response = await fetch(`/api/projects/${projectId}/files`)
      if (response.ok) {
        const data = await response.json()
        setFiles(data)
      }
    } catch (error) {
      console.error('[v0] Failed to load files:', error)
    } finally {
      setLoading(false)
    }
  }

  function buildFileTree(files: FileItem[]): FileTreeNode[] {
    const root: { [key: string]: FileTreeNode } = {}

    files.forEach((file) => {
      const parts = file.file_path.split('/')
      let current = root

      parts.forEach((part, index) => {
        if (!current[part]) {
          current[part] = {
            name: part,
            path: parts.slice(0, index + 1).join('/'),
            type: index === parts.length - 1 ? 'file' : 'folder',
            children: index === parts.length - 1 ? undefined : {},
          }
        }

        if (index === parts.length - 1 && file.id) {
          current[part].fileId = file.id
        }

        if (index < parts.length - 1) {
          current = (current[part].children || {}) as { [key: string]: FileTreeNode }
        }
      })
    })

    return Object.values(root).sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  }

  function toggleFolder(path: string) {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }

  function renderTree(nodes: FileTreeNode[], depth: number = 0) {
    return nodes.map((node) => (
      <div key={node.path}>
        {node.type === 'folder' ? (
          <>
            <button
              onClick={() => toggleFolder(node.path)}
              className="w-full text-left px-2 py-1 hover:bg-accent rounded flex items-center gap-1 text-sm"
            >
              {expandedFolders.has(node.path) ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
              <Folder size={16} />
              <span>{node.name}</span>
            </button>
            {expandedFolders.has(node.path) && node.children && (
              <div className="pl-2">{renderTree(Object.values(node.children), depth + 1)}</div>
            )}
          </>
        ) : (
          <button
            onClick={() => node.fileId && onSelectFile(node.fileId, node.name)}
            className="w-full text-left px-2 py-1 hover:bg-accent rounded flex items-center gap-1 text-sm"
          >
            <File size={16} />
            <span className="truncate">{node.name}</span>
          </button>
        )}
      </div>
    ))
  }

  const filteredFiles = files.filter((f) =>
    f.file_path.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const tree = buildFileTree(filteredFiles)

  return (
    <div className="space-y-4">
      <Input
        placeholder="Search files..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="h-8 text-sm"
      />

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading files...</div>
      ) : files.length === 0 ? (
        <div className="text-sm text-muted-foreground">No files in this project</div>
      ) : (
        <div className="space-y-1 text-sm">{renderTree(tree)}</div>
      )}
    </div>
  )
}
