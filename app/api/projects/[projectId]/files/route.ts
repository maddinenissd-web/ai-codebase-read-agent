import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const supabase = await createClient()
  const { projectId } = await params

  const { data: files, error } = await supabase
    .from('files')
    .select('id, file_path, file_name, language, lines_of_code, created_at')
    .eq('project_id', projectId)
    .order('file_path')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(files)
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const supabase = await createClient()
  const { projectId } = await params

  const body = await request.json()
  const { file_path, file_name, content, language } = body

  const lines_of_code = content.split('\n').length

  const { data: file, error } = await supabase
    .from('files')
    .insert([
      {
        project_id: projectId,
        file_path,
        file_name,
        content,
        language,
        lines_of_code,
      },
    ])
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(file, { status: 201 })
}
