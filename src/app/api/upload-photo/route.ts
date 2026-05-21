import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const driverName = (formData.get('driverName') as string) || '不明'
    const vehicleNumber = (formData.get('vehicleNumber') as string) || '不明'
    const statusLabel = (formData.get('statusLabel') as string) || '報告'

    if (!file) return NextResponse.json({ error: 'ファイルがありません' }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const today = new Date().toLocaleDateString('sv-SE')
    const ext = file.name.split('.').pop() || 'jpg'
    const timestamp = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '-')
    const fileName = `${timestamp}_${statusLabel}.${ext}`

    // 本番(Vercel)はSupabase Storage、ローカルはデスクトップへ保存
    if (process.env.VERCEL) {
      const storagePath = `${today}/${vehicleNumber}_${driverName}/${fileName}`
      const { error } = await supabase.storage.from('photos').upload(storagePath, buffer, { contentType: file.type })
      if (error) throw error
      const { data } = supabase.storage.from('photos').getPublicUrl(storagePath)
      return NextResponse.json({ ok: true, url: data.publicUrl, fileName })
    } else {
      // ローカル：デスクトップに保存
      const { writeFile, mkdir } = await import('fs/promises')
      const path = await import('path')
      const saveDir = path.join(
        process.env.USERPROFILE || process.env.HOME || '',
        'Desktop', '配車管理写真フォルダ', today, `${vehicleNumber}_${driverName}`
      )
      await mkdir(saveDir, { recursive: true })
      await writeFile(path.join(saveDir, fileName), buffer)
      return NextResponse.json({ ok: true, fileName })
    }
  } catch (e) {
    const err = e as Error
    console.error('Upload error:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
