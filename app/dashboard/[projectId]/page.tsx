'use client'

import { useParams, useRouter } from 'next/navigation'
import FileTreeBrowser from '@/components/FileTreeBrowser'
import CodeViewer from '@/components/CodeViewer'
import QueryPanel from '@/components/QueryPanel'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { ArrowLeft, FileCode, MessageSquare, Code2 } from 'lucide-react'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import { ThemeToggle } from '@/components/ThemeToggle'

interface ViewState {
  selectedFileId?: string
  selectedFileName?: string
}

export default function ProjectDashboard() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.projectId as string
  const [viewState, setViewState] = useState<ViewState>({})
  const [isNavigating, startNavigating] = useTransition()

  return (
    <div className="h-screen flex flex-col bg-background">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm shrink-0">
        <div className="px-4 py-3 flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            disabled={isNavigating}
            onClick={() => {
              startNavigating(() => {
                router.push('/dashboard')
              })
            }}
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            {isNavigating ? 'Going back...' : 'Projects'}
          </Button>
          <div className="h-6 w-px bg-border" />
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Code2 className="h-4 w-4" />
            </div>
            <span className="font-semibold text-sm">Project Workspace</span>
          </div>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Sidebar - file tree */}
          <ResizablePanel defaultSize={20} minSize={12} maxSize={40} className="bg-sidebar">
            <aside className="h-full border-r border-sidebar-border flex flex-col">
              <div className="p-4 border-b border-sidebar-border">
                <div className="flex items-center gap-2 text-sidebar-foreground">
                  <FileCode className="h-4 w-4" />
                  <h2 className="font-semibold text-sm">Files</h2>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-2">
                <FileTreeBrowser
                  projectId={projectId}
                  onSelectFile={(fileId, fileName) =>
                    setViewState({ selectedFileId: fileId, selectedFileName: fileName })
                  }
                />
              </div>
            </aside>
          </ResizablePanel>

          <ResizableHandle withHandle />

          {/* Main content area - code viewer + query split vertically */}
          <ResizablePanel defaultSize={80} minSize={40}>
            <ResizablePanelGroup direction="vertical">
              {/* Code viewer */}
              <ResizablePanel defaultSize={60} minSize={20}>
                <div className="h-full overflow-hidden">
                  {viewState.selectedFileId ? (
                    <CodeViewer
                      projectId={projectId}
                      fileId={viewState.selectedFileId}
                      fileName={viewState.selectedFileName}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center max-w-md px-6">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground mx-auto mb-4">
                          <FileCode className="h-7 w-7" />
                        </div>
                        <h3 className="font-semibold text-lg mb-1">Select a file</h3>
                        <p className="text-sm text-muted-foreground">
                          Pick a file from the tree on the left to view its contents and analysis.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </ResizablePanel>

              <ResizableHandle withHandle />

              {/* Query panel */}
              <ResizablePanel defaultSize={40} minSize={15}>
                <div className="h-full flex flex-col bg-muted/20">
                  <div className="px-4 py-2 border-b border-border bg-card/30 shrink-0 flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <span className="text-sm font-semibold">Query</span>
                  </div>
                  <div className="flex-1 overflow-auto p-4">
                    <QueryPanel projectId={projectId} />
                  </div>
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
