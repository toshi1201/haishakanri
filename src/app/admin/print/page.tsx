'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Assignment, DriverStatus, STATUS_LABELS } from '@/lib/types'

const ROUTE_STATUS_LABEL: Record<string, string> = {
  loading_complete: '積込完了', departed: '出発', arrived: '到着', completed: '完了', delayed: '遅延',
}

function fmt(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
}

function PrintContent() {
  const searchParams = useSearchParams()
  const date = searchParams.get('date') || new Date().toISOString().split('T')[0]
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    const { data } = await supabase
      .from('assignments')
      .select('*, dispatch_sessions!inner(date)')
      .eq('dispatch_sessions.date', date)
      .order('vehicle_number')
    setAssignments((data as Assignment[]) || [])
    setLoading(false)
  }, [date])

  useEffect(() => { fetchData() }, [fetchData])
  useEffect(() => {
    if (!loading && assignments.length > 0) setTimeout(() => window.print(), 500)
  }, [loading, assignments])

  const displayDate = new Date(date + 'T00:00:00').toLocaleDateString('ja-JP', {
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
  })

  if (loading) return <div className="p-8 text-gray-400">読み込み中...</div>

  return (
    <div className="p-6 max-w-5xl mx-auto font-sans text-sm">
      {/* 印刷時非表示 */}
      <div className="print:hidden flex items-center justify-between mb-4">
        <span className="text-sm text-gray-500">印刷プレビュー</span>
        <div className="flex gap-2">
          <button onClick={() => window.print()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700">
            🖨️ 印刷する
          </button>
          <button onClick={() => window.close()}
            className="border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm hover:bg-gray-50">
            閉じる
          </button>
        </div>
      </div>

      {/* ヘッダー */}
      <div className="border-b-2 border-gray-800 pb-2 mb-4">
        <h1 className="text-lg font-bold text-gray-900">配車完了状況レポート</h1>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>{displayDate}</span>
          <span>印刷日時：{new Date().toLocaleString('ja-JP')}</span>
        </div>
      </div>

      {assignments.length === 0 ? (
        <p className="text-gray-400 text-center py-8">この日の配車データがありません</p>
      ) : (
        <div className="space-y-3">
          {assignments.map(a => {
            const delayLogs = (a.routes || []).flatMap(r =>
              (r.logs || []).filter(l => l.status === 'delayed')
                .map(l => `便${r.sequence}：${l.delay_reason || '遅延'}${l.comment ? '（' + l.comment + '）' : ''}`)
            )
            return (
              <div key={a.id} className={`border rounded overflow-hidden ${
                a.status === 'completed' ? 'border-green-400' :
                a.status === 'delayed' || a.status === 'trouble' ? 'border-orange-400' : 'border-gray-300'
              }`}>
                {/* ドライバーヘッダー行 */}
                <div className={`flex items-center justify-between px-3 py-1.5 text-sm font-bold ${
                  a.status === 'completed' ? 'bg-green-50' :
                  a.status === 'delayed' || a.status === 'trouble' ? 'bg-orange-50' : 'bg-gray-50'
                }`}>
                  <span>{a.vehicle_number}　{a.driver_name}</span>
                  <div className="flex items-center gap-4 text-xs font-normal">
                    <span>確認：{fmt(a.confirmed_at)}</span>
                    <span className="font-bold">{STATUS_LABELS[a.status as DriverStatus]}</span>
                  </div>
                </div>

                {/* 便ごとの詳細テーブル */}
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-600">
                      <th className="border-t border-gray-200 px-2 py-1 text-left w-8">便</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-left">区間</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-center w-16">積込完了</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-center w-14">出発</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-center w-14">到着</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-center w-14">完了</th>
                      <th className="border-t border-l border-gray-200 px-2 py-1 text-left">遅延・備考</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(a.routes || []).map((r, i) => {
                      const getTime = (status: string) =>
                        (r.logs || []).find(l => l.status === status)?.time
                      const routeDelay = (r.logs || []).filter(l => l.status === 'delayed')
                        .map(l => `${l.delay_reason || '遅延'}${l.comment ? '（' + l.comment + '）' : ''}`)
                        .join(' / ')
                      return (
                        <tr key={i} className={r.completed ? 'bg-green-50' : 'bg-white'}>
                          <td className="border-t border-gray-200 px-2 py-1.5 font-bold text-center">{r.sequence}</td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5">
                            <span className={r.completed ? 'line-through text-gray-400' : ''}>
                              {r.from} → {r.to}
                            </span>
                            {r.completed && <span className="ml-1 text-green-600 font-bold">✓</span>}
                          </td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5 text-center">
                            {fmt(getTime('loading_complete'))}
                          </td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5 text-center">
                            {fmt(getTime('departed'))}
                          </td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5 text-center">
                            {fmt(getTime('arrived'))}
                          </td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5 text-center font-bold">
                            {fmt(getTime('completed'))}
                          </td>
                          <td className="border-t border-l border-gray-200 px-2 py-1.5 text-orange-600">
                            {routeDelay}
                            {(r.logs || []).filter(l => l.comment && l.status !== 'delayed').map((l, j) => (
                              <span key={j} className="text-gray-500 ml-1">「{l.comment}」</span>
                            ))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {/* 遅延サマリー */}
                {delayLogs.length > 0 && (
                  <div className="px-3 py-1 bg-orange-50 text-xs text-orange-700 border-t border-orange-200">
                    ⚠️ {delayLogs.join('　')}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* フッター */}
      <div className="mt-4 pt-2 border-t border-gray-300 flex justify-between text-xs text-gray-500">
        <span>合計 {assignments.length} 件</span>
        <span>完了 {assignments.filter(a => a.status === 'completed').length} 件</span>
        <span>遅延 {assignments.filter(a => a.status === 'delayed').length} 件</span>
        <span>未確認 {assignments.filter(a => a.status === 'unconfirmed').length} 件</span>
      </div>

      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 1cm; }
          body { font-size: 9pt; }
        }
      `}</style>
    </div>
  )
}

export default function PrintPage() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">読み込み中...</div>}>
      <PrintContent />
    </Suspense>
  )
}
