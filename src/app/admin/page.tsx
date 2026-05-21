'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Assignment, Route, STATUS_LABELS, STATUS_COLORS, DriverStatus } from '@/lib/types'

const STORAGE_KEY = 'admin_password'
const DEFAULT_PASSWORD = '0000'

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<'current' | 'new' | 'confirm'>('current')
  const [current, setCurrent] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')

  const getPassword = () => localStorage.getItem(STORAGE_KEY) || DEFAULT_PASSWORD

  const activeInput = step === 'current' ? current : step === 'new' ? newPw : confirm
  const setActiveInput = step === 'current' ? setCurrent : step === 'new' ? setNewPw : setConfirm

  const handleDigit = (d: string) => {
    if (activeInput.length >= 4) return
    const next = activeInput + d
    setActiveInput(next)
    setError('')
    if (next.length === 4) setTimeout(() => handleNext(next), 100)
  }

  const handleDelete = () => setActiveInput(activeInput.slice(0, -1))

  const handleNext = (val: string) => {
    if (step === 'current') {
      if (val !== getPassword()) { setError('現在のパスワードが違います'); setCurrent(''); return }
      setStep('new')
    } else if (step === 'new') {
      setStep('confirm')
    } else {
      if (val !== newPw) { setError('パスワードが一致しません'); setConfirm(''); return }
      localStorage.setItem(STORAGE_KEY, newPw)
      onClose()
      alert('パスワードを変更しました')
    }
  }

  const stepLabel = { current: '現在のパスワード', new: '新しいパスワード（4桁）', confirm: '新しいパスワード（確認）' }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-xs space-y-5 shadow-2xl">
        <h2 className="text-lg font-bold text-center text-gray-800">パスワード変更</h2>
        <p className="text-sm text-center text-gray-500">{stepLabel[step]}</p>

        <div className="flex justify-center gap-3">
          {[0,1,2,3].map(i => (
            <div key={i} className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center text-2xl font-bold transition-colors ${
              i < activeInput.length ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200 bg-gray-50'
            }`}>
              {i < activeInput.length ? '●' : ''}
            </div>
          ))}
        </div>

        {error && <p className="text-red-500 text-sm text-center">{error}</p>}

        <div className="grid grid-cols-3 gap-2">
          {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((key, i) => (
            <button key={i} onClick={() => key === '⌫' ? handleDelete() : key ? handleDigit(key) : undefined}
              disabled={!key}
              className={`h-14 rounded-xl text-xl font-bold transition-colors ${
                key === '⌫' ? 'bg-red-50 text-red-500 hover:bg-red-100' :
                key ? 'bg-gray-100 hover:bg-gray-200 text-gray-800' : 'invisible'
              }`}>
              {key}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="w-full text-gray-400 text-sm py-2">キャンセル</button>
      </div>
    </div>
  )
}

function RouteList({ routes, compact = false }: { routes: Route[]; compact?: boolean }) {
  if (!routes || routes.length === 0) return null
  return (
    <div className={compact ? 'space-y-0.5' : 'space-y-1'}>
      {routes.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5">
          {r.completed ? (
            <span className="text-green-500 text-xs font-bold shrink-0">✓</span>
          ) : (
            <span className="text-gray-300 text-xs shrink-0">●</span>
          )}
          <span className={`${compact ? 'text-xs' : 'text-sm'} ${r.completed ? 'line-through text-gray-400' : 'text-gray-600'}`}>
            便{r.sequence}：{r.from} → {r.to}
          </span>
        </div>
      ))}
    </div>
  )
}

function routeSummary(routes: Route[]) {
  if (!routes || routes.length === 0) return null
  const done = routes.filter(r => r.completed).length
  const total = routes.length
  if (total === 1) return null
  return (
    <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${done === total ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
      {done}/{total}完了
    </span>
  )
}

interface EditState {
  id: string
  vehicle_number: string
  driver_name: string
  routes: Route[]
}

function EditModal({ initial, onClose, onSave }: { initial: EditState; onClose: () => void; onSave: (s: EditState) => Promise<void> }) {
  const [state, setState] = useState<EditState>(JSON.parse(JSON.stringify(initial)))
  const [saving, setSaving] = useState(false)

  const updateRoute = (i: number, field: 'from' | 'to', val: string) => {
    setState(prev => ({ ...prev, routes: prev.routes.map((r, j) => j === i ? { ...r, [field]: val } : r) }))
  }

  const addRoute = () => {
    setState(prev => ({ ...prev, routes: [...prev.routes, { sequence: prev.routes.length + 1, from: '', to: '' }] }))
  }

  const removeRoute = (i: number) => {
    setState(prev => ({
      ...prev,
      routes: prev.routes.filter((_, j) => j !== i).map((r, j) => ({ ...r, sequence: j + 1 }))
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    await onSave(state)
    setSaving(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end z-50">
      <div className="bg-white w-full rounded-t-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <h3 className="font-bold text-lg text-gray-800">配車内容を編集</h3>

        <div className="flex gap-2">
          <div className="w-24">
            <label className="text-xs text-gray-500">車番</label>
            <input value={state.vehicle_number} onChange={e => setState(p => ({ ...p, vehicle_number: e.target.value }))}
              className="w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-500">ドライバー名</label>
            <input value={state.driver_name} onChange={e => setState(p => ({ ...p, driver_name: e.target.value }))}
              className="w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-gray-500 font-bold">コース</label>
          {state.routes.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs text-gray-400 w-6 shrink-0">便{r.sequence}</span>
              <input value={r.from} onChange={e => updateRoute(i, 'from', e.target.value)}
                placeholder="積み地" className="flex-1 border rounded-xl px-2 py-2 text-sm" />
              <span className="text-gray-400 text-xs">→</span>
              <input value={r.to} onChange={e => updateRoute(i, 'to', e.target.value)}
                placeholder="降ろし地" className="flex-1 border rounded-xl px-2 py-2 text-sm" />
              <button onClick={() => removeRoute(i)} className="text-red-400 hover:text-red-600 text-lg shrink-0">×</button>
            </div>
          ))}
          <button onClick={addRoute} className="w-full border-2 border-dashed border-gray-300 text-gray-500 text-sm py-2 rounded-xl hover:bg-gray-50">
            + 便を追加
          </button>
        </div>

        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 border border-gray-300 text-gray-600 py-3 rounded-xl font-bold">
            キャンセル
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold disabled:opacity-50">
            {saving ? '保存中...' : '保存する'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [loading, setLoading] = useState(true)
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({})
  const [savingNote, setSavingNote] = useState<string | null>(null)
  const [showChangePw, setShowChangePw] = useState(false)
  const [editTarget, setEditTarget] = useState<EditState | null>(null)

  const fetchAssignments = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('assignments')
      .select('*, dispatch_sessions!inner(date, admin_notes)')
      .eq('dispatch_sessions.date', selectedDate)
      .order('created_at')

    setAssignments((data as Assignment[]) || [])
    setLoading(false)
  }, [selectedDate])

  useEffect(() => {
    fetchAssignments()
    const channel = supabase
      .channel('assignments-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assignments' }, fetchAssignments)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [fetchAssignments])

  const saveNote = async (assignmentId: string) => {
    setSavingNote(assignmentId)
    await supabase.from('assignments').update({ admin_note: adminNotes[assignmentId] }).eq('id', assignmentId)
    setSavingNote(null)
  }

  const saveEdit = async (state: EditState) => {
    await supabase.from('assignments').update({
      vehicle_number: state.vehicle_number,
      driver_name: state.driver_name,
      routes: state.routes,
    }).eq('id', state.id)
    await fetchAssignments()
  }

  const unconfirmed = assignments.filter(a => a.status === 'unconfirmed')
  const delayed = assignments.filter(a => a.status === 'delayed' || a.status === 'trouble')
  const completed = assignments.filter(a => a.status === 'completed')

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-600 text-white px-4 py-3 shadow">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">管理者ダッシュボード</h1>
          <div className="flex gap-2">
            <button
              onClick={() => window.open(`/admin/print?date=${selectedDate}`, '_blank')}
              className="bg-white text-blue-600 text-sm font-bold px-3 py-1 rounded-lg hover:bg-blue-50"
            >
              🖨️ 印刷
            </button>
            <Link href="/admin/dispatch" className="bg-white text-blue-600 text-sm font-bold px-3 py-1 rounded-lg">
              + 配車入力
            </Link>
          </div>
        </div>
        <div className="flex items-center justify-between mt-1">
          <Link href="/" className="text-blue-100 text-sm hover:text-white">← メニューへ戻る</Link>
          <button onClick={() => setShowChangePw(true)} className="text-blue-100 text-xs hover:text-white">
            🔑 パスワード変更
          </button>
        </div>
      </header>
      {showChangePw && <ChangePasswordModal onClose={() => setShowChangePw(false)} />}
      {editTarget && <EditModal initial={editTarget} onClose={() => setEditTarget(null)} onSave={saveEdit} />}

      <div className="p-4 space-y-4">
        {/* 日付選択 */}
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {[{ label: '昨日', offset: -1 }, { label: '本日', offset: 0 }, { label: '明日', offset: 1 }].map(({ label, offset }) => {
              const d = new Date()
              d.setDate(d.getDate() + offset)
              const val = d.toISOString().split('T')[0]
              return (
                <button
                  key={label}
                  onClick={() => setSelectedDate(val)}
                  className={`py-2 rounded-xl text-sm font-bold border transition-colors ${
                    selectedDate === val
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-blue-50'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="flex-1 border rounded-xl px-3 py-2 text-sm"
            />
            <button onClick={fetchAssignments} className="bg-blue-600 text-white text-sm font-bold px-4 py-2 rounded-xl">
              表示
            </button>
          </div>
        </div>

        {/* サマリーカード */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-red-600">{unconfirmed.length}</div>
            <div className="text-xs text-red-500">未確認</div>
          </div>
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-orange-600">{delayed.length}</div>
            <div className="text-xs text-orange-500">遅延/トラブル</div>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center">
            <div className="text-2xl font-bold text-green-600">{completed.length}</div>
            <div className="text-xs text-green-500">完了</div>
          </div>
        </div>

        {/* 未確認アラート */}
        {unconfirmed.length > 0 && (
          <div className="bg-red-50 border border-red-300 rounded-xl p-3 space-y-2">
            <h3 className="font-bold text-red-700 text-sm">⚠️ 未確認ドライバー</h3>
            {unconfirmed.map(a => (
              <div key={a.id} className="pl-2 border-l-2 border-red-300">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-red-700">{a.vehicle_number} {a.driver_name}</span>
                  {routeSummary(a.routes)}
                </div>
                <RouteList routes={a.routes} compact />
              </div>
            ))}
          </div>
        )}

        {/* 配車一覧 */}
        <h2 className="font-bold text-gray-700">配車一覧（{assignments.length}件）</h2>
        {loading ? (
          <div className="text-center text-gray-400 py-8">読み込み中...</div>
        ) : assignments.length === 0 ? (
          <div className="text-center text-gray-400 py-8">
            <p>配車データがありません</p>
            <Link href="/admin/dispatch" className="text-blue-500 text-sm mt-2 block">配車文を入力する →</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {assignments.map(a => (
              <div key={a.id} className="bg-white rounded-xl shadow-sm border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{a.vehicle_number} {a.driver_name}</span>
                    {routeSummary(a.routes)}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditTarget({ id: a.id, vehicle_number: a.vehicle_number, driver_name: a.driver_name, routes: a.routes })}
                      className="text-xs text-blue-500 hover:text-blue-700 border border-blue-200 px-2 py-0.5 rounded-lg"
                    >
                      ✏️ 編集
                    </button>
                    <span className={`text-xs px-2 py-1 rounded-full border font-medium ${STATUS_COLORS[a.status as DriverStatus]}`}>
                      {STATUS_LABELS[a.status as DriverStatus]}
                    </span>
                  </div>
                </div>

                <RouteList routes={a.routes} />

                <div className="text-xs text-gray-400 flex flex-wrap gap-2">
                  {a.confirmed_at && <span>確認：{new Date(a.confirmed_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>}
                  {a.departed_at && <span>出発：{new Date(a.departed_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>}
                  {a.arrived_at && <span>到着：{new Date(a.arrived_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>}
                  {a.completed_at && <span>完了：{new Date(a.completed_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span>}
                </div>

                {/* 管理者メモ */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="管理者メモ（ドライバーには非表示）"
                    value={adminNotes[a.id] ?? ''}
                    onChange={e => setAdminNotes(prev => ({ ...prev, [a.id]: e.target.value }))}
                    className="flex-1 border rounded text-xs px-2 py-1 text-gray-600"
                  />
                  <button
                    onClick={() => saveNote(a.id)}
                    disabled={savingNote === a.id}
                    className="text-xs bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded"
                  >
                    保存
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t">
          <Link href="/admin/history" className="text-blue-500 text-sm">過去の履歴を見る →</Link>
        </div>
      </div>
    </div>
  )
}
