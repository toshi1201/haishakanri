'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DispatchSession, Assignment, STATUS_LABELS, STATUS_COLORS, DriverStatus } from '@/lib/types'

export default function History() {
  const [sessions, setSessions] = useState<(DispatchSession & { assignments: Assignment[] })[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    const fetchHistory = async () => {
      const { data: sessionData } = await supabase
        .from('dispatch_sessions')
        .select('*')
        .order('date', { ascending: false })
        .limit(30)

      if (!sessionData) { setLoading(false); return }

      const sessionsWithAssignments = await Promise.all(
        sessionData.map(async (session) => {
          const { data: assignments } = await supabase
            .from('assignments')
            .select('*')
            .eq('session_id', session.id)
            .order('created_at')
          return { ...session, assignments: (assignments as Assignment[]) || [] }
        })
      )
      setSessions(sessionsWithAssignments)
      setLoading(false)
    }
    fetchHistory()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-600 text-white px-4 py-3 flex items-center gap-3 shadow">
        <Link href="/admin" className="text-white text-lg">←</Link>
        <h1 className="text-lg font-bold">配車履歴</h1>
      </header>

      <div className="p-4 space-y-3">
        {loading ? (
          <div className="text-center text-gray-400 py-8">読み込み中...</div>
        ) : sessions.length === 0 ? (
          <div className="text-center text-gray-400 py-8">履歴がありません</div>
        ) : (
          sessions.map(session => (
            <div key={session.id} className="bg-white rounded-xl border shadow-sm">
              <button
                onClick={() => setExpanded(expanded === session.id ? null : session.id)}
                className="w-full px-4 py-3 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-gray-800">
                    {new Date(session.date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' })}
                  </div>
                  <div className="text-xs text-gray-400">{session.assignments.length}件</div>
                </div>
                <div className="flex gap-1">
                  {session.assignments.filter(a => a.status === 'completed').length > 0 && (
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                      完了{session.assignments.filter(a => a.status === 'completed').length}
                    </span>
                  )}
                  {session.assignments.filter(a => a.status === 'delayed').length > 0 && (
                    <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">
                      遅延{session.assignments.filter(a => a.status === 'delayed').length}
                    </span>
                  )}
                  <span className="text-gray-400">{expanded === session.id ? '▲' : '▼'}</span>
                </div>
              </button>

              {expanded === session.id && (
                <div className="border-t px-4 py-3 space-y-2">
                  {session.assignments.map(a => (
                    <div key={a.id} className="flex items-center justify-between text-sm">
                      <span className="text-gray-800">{a.vehicle_number} {a.driver_name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[a.status as DriverStatus]}`}>
                        {STATUS_LABELS[a.status as DriverStatus]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
