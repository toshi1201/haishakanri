'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Assignment, DriverStatus, Route, RouteLog, STATUS_LABELS, STATUS_COLORS, DELAY_REASONS } from '@/lib/types'

const ROUTE_BUTTONS: { status: string; label: string; color: string; emoji: string }[] = [
  { status: 'loading_complete', label: '積込完了', color: 'bg-blue-400 hover:bg-blue-500', emoji: '📦' },
  { status: 'departed', label: '出発', color: 'bg-indigo-500 hover:bg-indigo-600', emoji: '🚛' },
  { status: 'arrived', label: '到着', color: 'bg-purple-500 hover:bg-purple-600', emoji: '📍' },
  { status: 'completed', label: '完了', color: 'bg-green-500 hover:bg-green-600', emoji: '🎉' },
  { status: 'delayed', label: '遅延', color: 'bg-orange-400 hover:bg-orange-500', emoji: '⏰' },
]

const GLOBAL_BUTTONS: { status: DriverStatus; label: string; color: string; emoji: string }[] = [
  { status: 'confirmed', label: '配車を確認しました', color: 'bg-yellow-400 hover:bg-yellow-500', emoji: '✅' },
  { status: 'trouble', label: 'トラブル発生', color: 'bg-red-500 hover:bg-red-600', emoji: '🚨' },
  { status: 'reported', label: '連絡済み', color: 'bg-gray-400 hover:bg-gray-500', emoji: '📞' },
]

const ROUTE_STATUS_LABEL: Record<string, string> = {
  loading_complete: '積込完了', departed: '出発', arrived: '到着', completed: '完了', delayed: '遅延',
}

interface ModalState {
  type: 'route' | 'global'
  status: string
  routeIndex?: number
}

export default function DriverDetail() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [modal, setModal] = useState<ModalState | null>(null)
  const [comment, setComment] = useState('')
  const [delayReason, setDelayReason] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)

  const fetchAssignment = useCallback(async () => {
    const { data } = await supabase.from('assignments').select('*').eq('id', id).single()
    setAssignment(data as Assignment)
    setLoading(false)
  }, [id])

  useEffect(() => { fetchAssignment() }, [fetchAssignment])

  const uploadPhoto = async (file: File, statusLabel: string): Promise<string | null> => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('driverName', assignment?.driver_name || '')
    formData.append('vehicleNumber', assignment?.vehicle_number || '')
    formData.append('statusLabel', statusLabel)

    const res = await fetch('/api/upload-photo', { method: 'POST', body: formData })
    if (!res.ok) return null
    const data = await res.json()
    return data.fileName || null
  }

  const closeModal = () => { setModal(null); setComment(''); setDelayReason(''); setPhoto(null) }

  const handleRouteStatus = async (routeIndex: number, status: string, delayReasonVal?: string) => {
    if (!assignment) return
    setSubmitting(true)
    const statusLabel = ROUTE_STATUS_LABEL[status] ?? status
    let photoUrl: string | null = null
    if (photo) photoUrl = await uploadPhoto(photo, statusLabel)

    const log: RouteLog = {
      status,
      time: new Date().toISOString(),
      comment: comment || undefined,
      delay_reason: delayReasonVal || undefined,
    }
    const newRoutes: Route[] = assignment.routes.map((r, i) => {
      if (i !== routeIndex) return r
      const newLogs = [...(r.logs || []), log]
      const completed = status === 'completed'
      return { ...r, status, completed, logs: newLogs }
    })

    await supabase.from('assignments').update({ routes: newRoutes }).eq('id', id)

    if (photoUrl) {
      await supabase.from('status_logs').insert({
        assignment_id: id, status, comment: comment || null,
        delay_reason: delayReasonVal || null, photo_url: photoUrl,
        timestamp: new Date().toISOString(),
      })
    }

    closeModal()
    await fetchAssignment()
    setSubmitting(false)
  }

  const handleGlobalStatus = async (status: DriverStatus) => {
    setSubmitting(true)
    const statusLabel = STATUS_LABELS[status] ?? status
    let photoUrl: string | null = null
    if (photo) photoUrl = await uploadPhoto(photo, statusLabel)

    await fetch(`/api/assignments/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, comment: comment || null, photo_url: photoUrl }),
    })

    closeModal()
    await fetchAssignment()
    setSubmitting(false)
  }

  const handleSubmit = async () => {
    if (!modal) return
    if (modal.type === 'route') {
      if (modal.status === 'delayed') {
        if (!delayReason) return
        await handleRouteStatus(modal.routeIndex!, modal.status, delayReason)
      } else {
        await handleRouteStatus(modal.routeIndex!, modal.status)
      }
    } else {
      await handleGlobalStatus(modal.status as DriverStatus)
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-400">読み込み中...</div>
  if (!assignment) return <div className="min-h-screen flex items-center justify-center text-gray-400">データが見つかりません</div>

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      <header className="bg-green-600 text-white px-4 py-3 shadow">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{assignment.driver_name}</h1>
            <p className="text-green-100 text-sm">車番 {assignment.vehicle_number}</p>
          </div>
          <span className={`text-xs px-3 py-1 rounded-full border font-bold ${STATUS_COLORS[assignment.status as DriverStatus]}`}>
            {STATUS_LABELS[assignment.status as DriverStatus]}
          </span>
        </div>
        <div className="flex gap-4 mt-2">
          <button onClick={() => router.back()} className="text-green-100 text-sm hover:text-white">← ドライバー選択へ</button>
          <a href="/" className="text-green-100 text-sm hover:text-white">メニューへ戻る</a>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* 全体操作ボタン */}
        <div className="grid grid-cols-3 gap-2">
          {GLOBAL_BUTTONS.map(btn => (
            <button
              key={btn.status}
              onClick={() => setModal({ type: 'global', status: btn.status })}
              disabled={submitting}
              className={`${btn.color} text-white font-bold py-3 rounded-xl text-xs transition-colors disabled:opacity-50 flex flex-col items-center gap-1`}
            >
              <span className="text-xl">{btn.emoji}</span>
              {btn.label}
            </button>
          ))}
        </div>

        {/* 便ごとのセクション */}
        {(assignment.routes || []).map((r, i) => (
          <div key={i} className={`bg-white rounded-xl border shadow-sm overflow-hidden ${r.completed ? 'opacity-75' : ''}`}>
            {/* 便ヘッダー */}
            <div className={`px-4 py-3 flex items-center justify-between ${r.completed ? 'bg-green-50' : 'bg-gray-50'}`}>
              <div className="flex items-center gap-2">
                <span className="bg-green-600 text-white text-xs px-2 py-0.5 rounded-full font-bold">便{r.sequence}</span>
                <span className="font-medium text-gray-800 text-sm">{r.from} → {r.to}</span>
              </div>
              {r.status && (
                <span className="text-xs font-bold text-gray-500">{ROUTE_STATUS_LABEL[r.status] ?? r.status}</span>
              )}
            </div>

            {/* 便ログ */}
            {(r.logs || []).length > 0 && (
              <div className="px-4 py-2 border-b space-y-1">
                {(r.logs || []).map((log, j) => (
                  <div key={j} className="flex items-start gap-2 text-xs text-gray-500">
                    <span className="shrink-0 font-medium text-gray-700">
                      {new Date(log.time).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span>{ROUTE_STATUS_LABEL[log.status] ?? log.status}</span>
                    {log.delay_reason && <span className="text-orange-500">({log.delay_reason})</span>}
                    {log.comment && <span className="text-gray-400">「{log.comment}」</span>}
                  </div>
                ))}
              </div>
            )}

            {/* 便ボタン */}
            <div className="grid grid-cols-5 gap-1 p-2">
              {ROUTE_BUTTONS.map(btn => (
                <button
                  key={btn.status}
                  onClick={() => setModal({ type: 'route', status: btn.status, routeIndex: i })}
                  disabled={submitting}
                  className={`${btn.color} text-white font-bold py-2 rounded-lg text-xs transition-colors disabled:opacity-50 flex flex-col items-center gap-0.5`}
                >
                  <span className="text-base">{btn.emoji}</span>
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* 全体タイムスタンプ */}
        <div className="bg-white rounded-xl border p-3 space-y-1">
          <h3 className="text-xs font-bold text-gray-500">全体記録</h3>
          {assignment.confirmed_at && <div className="text-xs text-gray-600">✅ 確認：{new Date(assignment.confirmed_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</div>}
          {assignment.completed_at && <div className="text-xs text-gray-600">🎉 完了：{new Date(assignment.completed_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</div>}
        </div>
      </div>

      {/* モーダル */}
      {modal && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50">
          <div className="bg-white w-full rounded-t-2xl p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-lg">
              {modal.type === 'route' && modal.routeIndex !== undefined
                ? `便${assignment.routes[modal.routeIndex].sequence}：${ROUTE_STATUS_LABEL[modal.status] ?? modal.status}`
                : STATUS_LABELS[modal.status as DriverStatus]}
            </h3>

            {/* 遅延理由 */}
            {modal.status === 'delayed' && (
              <div className="grid grid-cols-2 gap-2">
                {DELAY_REASONS.map(reason => (
                  <button
                    key={reason}
                    onClick={() => setDelayReason(reason)}
                    className={`border rounded-xl py-3 text-sm font-medium transition-colors ${
                      delayReason === reason ? 'bg-orange-100 border-orange-400 text-orange-700' : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            )}

            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="コメント（任意）"
              className="w-full border rounded-xl px-3 py-2 text-sm min-h-16"
            />

            <div>
              <label className="block text-sm text-gray-600 mb-1">写真添付（任意）</label>
              <label className={`flex items-center justify-center gap-2 w-full py-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                photo ? 'border-green-400 bg-green-50 text-green-700' : 'border-gray-300 bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}>
                <span className="text-xl">{photo ? '✅' : '📷'}</span>
                <span className="text-sm font-medium">{photo ? photo.name : '写真を撮る / 選ぶ'}</span>
                <input type="file" accept="image/*" capture="environment"
                  onChange={e => setPhoto(e.target.files?.[0] || null)} className="hidden" />
              </label>
              {photo && (
                <button onClick={() => setPhoto(null)} className="mt-1 text-xs text-red-400 hover:text-red-600">
                  ✕ 写真を取り消す
                </button>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 border border-gray-300 text-gray-600 py-3 rounded-xl font-bold">
                キャンセル
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || (modal.status === 'delayed' && !delayReason)}
                className="flex-1 bg-green-500 text-white py-3 rounded-xl font-bold disabled:opacity-50"
              >
                送信
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
