import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'
import { DriverStatus } from '@/lib/types'

const STATUS_TIMESTAMP_MAP: Partial<Record<DriverStatus, string>> = {
  confirmed: 'confirmed_at',
  departed: 'departed_at',
  arrived: 'arrived_at',
  completed: 'completed_at',
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { status, comment, delay_reason, photo_url } = await req.json()

  const timestampField = STATUS_TIMESTAMP_MAP[status as DriverStatus]
  const updateData: Record<string, unknown> = { status }
  if (timestampField) updateData[timestampField] = new Date().toISOString()

  const { error: updateError } = await supabase
    .from('assignments')
    .update(updateData)
    .eq('id', id)

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 })

  await supabase.from('status_logs').insert({
    assignment_id: id,
    status,
    comment: comment || null,
    delay_reason: delay_reason || null,
    photo_url: photo_url || null,
    timestamp: new Date().toISOString(),
  })

  return NextResponse.json({ ok: true })
}
