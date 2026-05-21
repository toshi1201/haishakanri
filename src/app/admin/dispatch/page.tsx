'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Route } from '@/lib/types'

interface ParsedAssignment {
  vehicle_number: string
  driver_name: string
  routes: Route[]
}

export default function DispatchInput() {
  const router = useRouter()
  const [text, setText] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [parsed, setParsed] = useState<ParsedAssignment[]>([])
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleParse = async () => {
    if (!text.trim()) return
    setParsing(true)
    setError('')
    try {
      const res = await fetch('/api/parse-dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setParsed(data.assignments || [])
    } catch (e) {
      setError('解析に失敗しました。もう一度お試しください。')
      console.error(e)
    } finally {
      setParsing(false)
    }
  }

  const updateParsed = (index: number, field: keyof ParsedAssignment, value: unknown) => {
    setParsed(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item))
  }

  const handleSave = async () => {
    if (parsed.length === 0) return
    setSaving(true)
    try {
      const { data: session, error: sessionError } = await supabase
        .from('dispatch_sessions')
        .insert({ date, raw_text: text })
        .select()
        .single()

      if (sessionError) throw sessionError

      const assignmentsToInsert = parsed.map(a => ({
        session_id: session.id,
        vehicle_number: a.vehicle_number,
        driver_name: a.driver_name,
        routes: a.routes,
        status: 'unconfirmed',
      }))

      const { error: assignError } = await supabase.from('assignments').insert(assignmentsToInsert)
      if (assignError) throw assignError

      router.push('/admin')
    } catch (e) {
      setError('保存に失敗しました。')
      console.error(e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-600 text-white px-4 py-3 flex items-center gap-3 shadow">
        <Link href="/admin" className="text-white text-lg">←</Link>
        <h1 className="text-lg font-bold">配車文入力</h1>
      </header>

      <div className="p-4 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">配車日</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="border rounded px-3 py-2 text-sm w-full"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">配車連絡文（LINEからコピペ）</label>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={'例：\n181 織原さん\n①DPL→ヨドバシ\n②湘南→舞浜・北上尾\n\n193 町田さん\n①ABC倉庫→XYZ店'}
            className="w-full border rounded-xl px-3 py-2 text-sm min-h-40 font-mono"
          />
        </div>

        {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">{error}</div>}

        <button
          onClick={handleParse}
          disabled={parsing || !text.trim()}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl transition-colors"
        >
          {parsing ? 'AI解析中...' : 'AIで自動解析'}
        </button>

        {/* 解析結果 */}
        {parsed.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-bold text-gray-700">解析結果（修正可能）</h2>
            {parsed.map((a, i) => (
              <div key={i} className="bg-white rounded-xl border p-4 space-y-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-xs text-gray-500">車番</label>
                    <input
                      value={a.vehicle_number}
                      onChange={e => updateParsed(i, 'vehicle_number', e.target.value)}
                      className="w-full border rounded px-2 py-1 text-sm"
                    />
                  </div>
                  <div className="flex-2">
                    <label className="text-xs text-gray-500">ドライバー名</label>
                    <input
                      value={a.driver_name}
                      onChange={e => updateParsed(i, 'driver_name', e.target.value)}
                      className="w-full border rounded px-2 py-1 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  {a.routes.map((r, j) => (
                    <div key={j} className="flex gap-2 items-center text-sm">
                      <span className="text-gray-400 w-6">便{r.sequence}</span>
                      <input
                        value={r.from}
                        onChange={e => {
                          const newRoutes = [...a.routes]
                          newRoutes[j] = { ...newRoutes[j], from: e.target.value }
                          updateParsed(i, 'routes', newRoutes)
                        }}
                        className="flex-1 border rounded px-2 py-1 text-xs"
                        placeholder="積み地"
                      />
                      <span className="text-gray-400">→</span>
                      <input
                        value={r.to}
                        onChange={e => {
                          const newRoutes = [...a.routes]
                          newRoutes[j] = { ...newRoutes[j], to: e.target.value }
                          updateParsed(i, 'routes', newRoutes)
                        }}
                        className="flex-1 border rounded px-2 py-1 text-xs"
                        placeholder="降ろし地"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl transition-colors"
            >
              {saving ? '保存中...' : `${parsed.length}件の配車を登録する`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
