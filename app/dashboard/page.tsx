'use client'

import { useState, useEffect, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { createClient } from '@/lib/supabase/client'
import FileUploadArea from '@/components/FileUploadArea'
import {
  FolderOpen,
  LogOut,
  Plus,
  Code2,
  Trash2,
  Loader2,
  Search,
  MoreVertical,
  Pencil,
  Upload,
  FileCode,
  ArrowRight,
  Folder,
  X,
} from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'

interface Project {
  id: string
  name: string
  description?: string
  created_at: string
  file_count?: number
}

export default function ProjectsList() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [creating, setCreating] = useState(false)

  // Rename dialog state
  const [renameTarget, setRenameTarget] = useState<Project | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renaming, setRenaming] = useState(false)

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Upload dialog state
  const [uploadTarget, setUploadTarget] = useState<Project | null>(null)

  const [navigatingTo, setNavigatingTo] = useState<string | null>(null)
  const [, startNavigating] = useTransition()
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadProjects()
  }, [])

  async function loadProjects() {
    try {
      const response = await fetch('/api/projects')
      if (response.ok) {
        const data = await response.json()
        setProjects(data)
      }
    } catch (error) {
      console.error('[v0] Failed to load projects:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return projects
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q),
    )
  }, [projects, search])

  const totalFiles = useMemo(
    () => projects.reduce((sum, p) => sum + (p.file_count ?? 0), 0),
    [projects],
  )

  async function createProject() {
    const name = newName.trim()
    if (!name) return
    setCreating(true)

    const tempProject: Project = {
      id: `temp-${Date.now()}`,
      name,
      description: newDescription.trim() || undefined,
      created_at: new Date().toISOString(),
      file_count: 0,
    }
    setProjects((prev) => [tempProject, ...prev])
    const description = newDescription.trim()
    setNewName('')
    setNewDescription('')
    setCreateOpen(false)

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      })

      if (response.ok) {
        const project = await response.json()
        setProjects((prev) => [
          { ...project, file_count: 0 },
          ...prev.filter((p) => p.id !== tempProject.id),
        ])
        // Open upload right away for new projects
        setUploadTarget({ ...project, file_count: 0 })
      } else {
        setProjects((prev) => prev.filter((p) => p.id !== tempProject.id))
      }
    } catch (error) {
      console.error('[v0] Failed to create project:', error)
      setProjects((prev) => prev.filter((p) => p.id !== tempProject.id))
    } finally {
      setCreating(false)
    }
  }

  async function renameProject() {
    if (!renameTarget) return
    const name = renameValue.trim()
    if (!name || name === renameTarget.name) {
      setRenameTarget(null)
      return
    }
    setRenaming(true)
    const previous = projects
    setProjects((prev) =>
      prev.map((p) => (p.id === renameTarget.id ? { ...p, name } : p)),
    )
    setRenameTarget(null)

    try {
      const response = await fetch(`/api/projects/${renameTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!response.ok) {
        setProjects(previous)
      }
    } catch (error) {
      console.error('[v0] Failed to rename project:', error)
      setProjects(previous)
    } finally {
      setRenaming(false)
    }
  }

  async function deleteProject() {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeletingId(target.id)
    setDeleteTarget(null)

    const previous = projects
    setProjects((prev) => prev.filter((p) => p.id !== target.id))

    try {
      const response = await fetch(`/api/projects/${target.id}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        setProjects(previous)
      }
    } catch (error) {
      console.error('[v0] Failed to delete project:', error)
      setProjects(previous)
    } finally {
      setDeletingId(null)
    }
  }

  function openProject(projectId: string) {
    setNavigatingTo(projectId)
    startNavigating(() => {
      router.push(`/dashboard/${projectId}`)
    })
  }

  function signOut() {
    router.push('/auth/login')
    supabase.auth.signOut().catch((err) =>
      console.error('[v0] Sign out failed:', err),
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="min-h-screen bg-background">
        {/* Sticky header */}
        <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-20">
          <div className="container mx-auto px-4 sm:px-6 py-3 flex justify-between items-center gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shrink-0">
                <Code2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold leading-tight truncate">
                  Codebase Agent
                </h1>
                <p className="text-[11px] text-muted-foreground hidden sm:block">
                  AI-powered code analysis
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <ThemeToggle />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out">
                    <LogOut className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Sign out</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-6xl">
          {/* Hero / Stats */}
          <section className="mb-6 sm:mb-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Projects
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload code, ask questions, get answers grounded in your codebase.
                </p>
              </div>
              <Button
                onClick={() => setCreateOpen(true)}
                size="default"
                className="shrink-0"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Project
              </Button>
            </div>

            {/* Stat cards */}
            {!loading && projects.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                <StatCard
                  icon={<Folder className="h-4 w-4" />}
                  label="Total projects"
                  value={projects.length.toString()}
                />
                <StatCard
                  icon={<FileCode className="h-4 w-4" />}
                  label="Files indexed"
                  value={totalFiles.toString()}
                />
                <StatCard
                  icon={<Code2 className="h-4 w-4" />}
                  label="Last activity"
                  value={
                    projects[0]
                      ? new Date(projects[0].created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })
                      : '—'
                  }
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            )}

            {/* Search */}
            {!loading && projects.length > 0 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Search projects..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 pr-9"
                  aria-label="Search projects"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground rounded p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Project grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="p-5 animate-pulse">
                  <div className="h-5 w-2/3 bg-muted rounded mb-3" />
                  <div className="h-3 w-full bg-muted rounded mb-2" />
                  <div className="h-3 w-1/3 bg-muted rounded mb-6" />
                  <div className="h-9 w-full bg-muted rounded" />
                </Card>
              ))}
            </div>
          ) : projects.length === 0 ? (
            <EmptyState onCreate={() => setCreateOpen(true)} />
          ) : filteredProjects.length === 0 ? (
            <Card className="p-10 text-center border-dashed">
              <Search className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="font-medium mb-1">No projects match &quot;{search}&quot;</p>
              <p className="text-sm text-muted-foreground">
                Try a different search term or clear the filter.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  isDeleting={deletingId === project.id}
                  isNavigating={navigatingTo === project.id}
                  onOpen={() => openProject(project.id)}
                  onUpload={() => setUploadTarget(project)}
                  onRename={() => {
                    setRenameValue(project.name)
                    setRenameTarget(project)
                  }}
                  onDelete={() => setDeleteTarget(project)}
                />
              ))}
            </div>
          )}
        </main>

        {/* Create project dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create new project</DialogTitle>
              <DialogDescription>
                Give your project a name. You can upload files right after.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="new-name">Name</Label>
                <Input
                  id="new-name"
                  placeholder="My awesome project"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      createProject()
                    }
                  }}
                  autoFocus
                  maxLength={200}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-description">
                  Description <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Textarea
                  id="new-description"
                  placeholder="What is this codebase about?"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={3}
                  maxLength={1000}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button onClick={createProject} disabled={!newName.trim() || creating}>
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create project
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Rename project dialog */}
        <Dialog
          open={renameTarget !== null}
          onOpenChange={(open) => !open && setRenameTarget(null)}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Rename project</DialogTitle>
              <DialogDescription>
                Choose a new name for this project.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2">
              <Label htmlFor="rename-input" className="sr-only">
                Project name
              </Label>
              <Input
                id="rename-input"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    renameProject()
                  }
                }}
                autoFocus
                maxLength={200}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRenameTarget(null)} disabled={renaming}>
                Cancel
              </Button>
              <Button onClick={renameProject} disabled={!renameValue.trim() || renaming}>
                {renaming ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Upload files dialog */}
        <Dialog
          open={uploadTarget !== null}
          onOpenChange={(open) => {
            if (!open) {
              setUploadTarget(null)
              loadProjects()
            }
          }}
        >
          <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Upload files
              </DialogTitle>
              <DialogDescription>
                Add code files to <span className="font-medium text-foreground">{uploadTarget?.name}</span>.
              </DialogDescription>
            </DialogHeader>
            {uploadTarget && (
              <div className="py-2">
                <FileUploadArea
                  projectId={uploadTarget.id}
                  onFilesUploaded={loadProjects}
                />
              </div>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setUploadTarget(null)
                  loadProjects()
                }}
              >
                Done
              </Button>
              {uploadTarget && (
                <Button
                  onClick={() => {
                    const id = uploadTarget.id
                    setUploadTarget(null)
                    openProject(id)
                  }}
                >
                  Open project
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete confirmation dialog */}
        <AlertDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this project?</AlertDialogTitle>
              <AlertDialogDescription>
                <span className="font-medium text-foreground">{deleteTarget?.name}</span> and all of its files,
                queries, and analyses will be permanently deleted. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={deleteProject}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete project
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  )
}

function StatCard({
  icon,
  label,
  value,
  className = '',
}: {
  icon: React.ReactNode
  label: string
  value: string
  className?: string
}) {
  return (
    <Card className={`p-3 sm:p-4 ${className}`}>
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground truncate">{label}</p>
          <p className="text-lg font-semibold leading-tight tabular-nums">{value}</p>
        </div>
      </div>
    </Card>
  )
}

function ProjectCard({
  project,
  isDeleting,
  isNavigating,
  onOpen,
  onUpload,
  onRename,
  onDelete,
}: {
  project: Project
  isDeleting: boolean
  isNavigating: boolean
  onOpen: () => void
  onUpload: () => void
  onRename: () => void
  onDelete: () => void
}) {
  const fileCount = project.file_count ?? 0
  const isPending = isDeleting || isNavigating

  return (
    <Card
      className={`group relative flex flex-col overflow-hidden border transition-all duration-150 ${
        isPending ? 'opacity-60 pointer-events-none' : 'hover:shadow-md hover:border-primary/30'
      }`}
    >
      <CardContent className="p-5 flex-1 flex flex-col">
        {/* Header row: icon + title + menu */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={onOpen}
            className="flex items-center gap-2.5 min-w-0 text-left rounded -m-1 p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Open project ${project.name}`}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary shrink-0 group-hover:bg-primary/15 transition-colors">
              <Folder className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-base leading-tight truncate group-hover:text-primary transition-colors">
                {project.name}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {new Date(project.created_at).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </div>
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 shrink-0"
                aria-label={`Actions for ${project.name}`}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={onUpload}>
                <Upload className="h-4 w-4 mr-2" />
                Upload files
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onRename}>
                <Pencil className="h-4 w-4 mr-2" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={onDelete}
                className="text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Description */}
        {project.description ? (
          <p className="text-sm text-muted-foreground line-clamp-2 mb-4 leading-relaxed">
            {project.description}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground/60 italic mb-4">No description</p>
        )}

        {/* Footer: file count + actions */}
        <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <FileCode className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              {fileCount} {fileCount === 1 ? 'file' : 'files'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onUpload}
                  className="h-8 w-8 p-0"
                  aria-label="Upload files"
                >
                  <Upload className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">Upload files</TooltipContent>
            </Tooltip>
            <Button size="sm" onClick={onOpen} className="h-8" disabled={isPending}>
              {isNavigating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Opening
                </>
              ) : (
                <>
                  Open
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <Card className="p-10 sm:p-16 text-center border-dashed border-2">
      <div className="flex flex-col items-center gap-4 max-w-sm mx-auto">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <FolderOpen className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">No projects yet</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create your first project to start uploading code and asking the agent questions about it.
          </p>
        </div>
        <Button onClick={onCreate} className="mt-2">
          <Plus className="h-4 w-4 mr-2" />
          Create your first project
        </Button>
      </div>
    </Card>
  )
}
