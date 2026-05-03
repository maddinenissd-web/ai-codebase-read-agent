import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const supabase = await createClient()
  const { projectId } = await params
  const searchParams = request.nextUrl.searchParams
  const query = searchParams.get('q') || ''

  if (!query) {
    return NextResponse.json([])
  }

  const { data: files, error } = await supabase
    .from('files')
    .select('id, file_path, file_name, language')
    .eq('project_id', projectId)
    .or(`file_path.ilike.%${query}%,file_name.ilike.%${query}%`)
    .limit(20)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(files)
}
