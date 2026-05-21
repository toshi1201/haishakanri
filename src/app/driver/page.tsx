'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Assignment, STATUS_LABELS, STATUS_COLORS, DriverStatus } from '@/lib/types'

export default function DriverSelect() {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedDate, setSelectedDate] = useState('')
  const [dateConfirmed, setDateConfirmed] = useState(false)

  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    setSelectedDate(today)
  }, [today])

  const fetchAssignments = async (date: string) => {
    setLoading(true)
    const { data } = await supabase
      .from('assignments')
      .select('*, dispatch_sessions!inner(date)')
      .eq('dispatch_sessions.date', date)
      .order('vehicle_number')

    setAssignments((data as Assignment[]) || [])
    setLoading(false)
    setDateConfirmed(true)
  }

  const handleDateConfirm = () => {
    if (selectedDate) fetchAssignments(selectedDate)
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('ja-JP', {
      month: 'long', day: 'numeric', weekday: 'long',
    })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-green-600 text-white px-4 py-3 shadow">
        <h1 className="text-lg font-bold">ドライバー選択</h1>
        <Link href="/" className="inline-block mt-1 text-green-100 text-sm hover:text-white">
          ← メニューへ戻る
        </Link>
      </header>

      <div className="p-4 space-y-4">
        {/* 日付選択 */}
        <div className="bg-white rounded-2xl border p-5 space-y-3">
          <h2 className="font-bold text-gray-700">日付を選択</h2>

          {/* クイック選択ボタン */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: '昨日', offset: -1 },
              { label: '本日', offset: 0 },
              { label: '明日', offset: 1 },
            ].map(({ label, offset }) => {
              const d = new Date()
              d.setDate(d.getDate() + offset)
              const val = d.toISOString().split('T')[0]
              return (
                <button
                  key={label}
                  onClick={() => { setSelectedDate(val); fetchAssignments(val) }}
                  className={`py-3 rounded-xl font-bold text-sm transition-colors border ${
                    selectedDate === val && dateConfirmed
                      ? 'bg-green-600 text-white border-green-600'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-green-50'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={e => { setSelectedDate(e.target.value); setDateConfirmed(false) }}
            className="w-full border rounded-xl px-4 py-3 text-base text-center"
          />
          <button
            onClick={handleDateConfirm}
            disabled={!selectedDate}
            className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-xl transition-colors"
          >
            この日付で確認
          </button>
        </div>

        {/* ドライバー一覧 */}
        {dateConfirmed && (
          <div className="space-y-3">
            <h2 className="font-bold text-gray-700">{formatDate(selectedDate)}の配車</h2>

            {loading ? (
              <div className="text-center text-gray-400 py-8">読み込み中...</div>
            ) : assignments.length === 0 ? (
              <div className="text-center text-gray-400 py-8">
                <div className="text-4xl mb-2">📋</div>
                <p>この日の配車は登録されていません</p>
              </div>
            ) : (
              assignments.map(a => (
                <Link key={a.id} href={`/driver/${a.id}`}>
                  <div className="bg-white rounded-2xl border shadow-sm p-5 flex items-center justify-between cursor-pointer hover:shadow-md transition-shadow">
                    <div>
                      <div className="text-xl font-bold text-gray-900">{a.driver_name}</div>
                      <div className="text-gray-400 text-sm">車番 {a.vehicle_number}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-gray-500 text-xs">{(a.routes || []).length}便</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[a.status as DriverStatus]}`}>
                          {STATUS_LABELS[a.status as DriverStatus]}
                        </span>
                      </div>
                    </div>
                    <div className="text-3xl text-gray-300">→</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
