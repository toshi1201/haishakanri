'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const DEFAULT_PASSWORD = '0000'
const STORAGE_KEY = 'admin_password'

export default function Home() {
  const router = useRouter()
  const [showModal, setShowModal] = useState(false)
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const inputRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

  useEffect(() => {
    if (showModal) {
      setInput('')
      setError('')
      setTimeout(() => inputRefs[0].current?.focus(), 100)
    }
  }, [showModal])

  const getPassword = () => {
    if (typeof window === 'undefined') return DEFAULT_PASSWORD
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_PASSWORD
  }

  const handleDigit = (digit: string) => {
    if (input.length >= 4) return
    const next = input + digit
    setInput(next)
    setError('')
    if (next.length === 4) {
      setTimeout(() => checkPassword(next), 100)
    }
  }

  const checkPassword = (pw: string) => {
    if (pw === getPassword()) {
      setShowModal(false)
      setInput('')
      router.push('/admin')
    } else {
      setError('パスワードが違います')
      setInput('')
    }
  }

  const handleDelete = () => setInput(prev => prev.slice(0, -1))

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">配車管理君</h1>
          <p className="text-gray-500 mt-2">どちらですか？</p>
        </div>

        <button onClick={() => setShowModal(true)} className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xl font-bold py-8 rounded-2xl text-center transition-colors shadow-lg">
          管理者
        </button>

        <Link href="/driver">
          <div className="w-full bg-green-600 hover:bg-green-700 text-white text-xl font-bold py-8 rounded-2xl text-center cursor-pointer transition-colors shadow-lg mt-4">
            ドライバー
          </div>
        </Link>
      </div>

      {/* パスワードモーダル */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-xs space-y-5 shadow-2xl">
            <h2 className="text-lg font-bold text-center text-gray-800">管理者パスワード</h2>

            {/* 入力表示 */}
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center text-2xl font-bold transition-colors ${
                  i < input.length ? 'border-blue-500 bg-blue-50 text-blue-600' : 'border-gray-200 bg-gray-50'
                }`}>
                  {i < input.length ? '●' : ''}
                </div>
              ))}
            </div>

            {error && <p className="text-red-500 text-sm text-center">{error}</p>}

            {/* テンキー */}
            <div className="grid grid-cols-3 gap-2">
              {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((key, i) => (
                <button
                  key={i}
                  onClick={() => key === '⌫' ? handleDelete() : key ? handleDigit(key) : undefined}
                  disabled={!key}
                  className={`h-14 rounded-xl text-xl font-bold transition-colors ${
                    key === '⌫' ? 'bg-red-50 text-red-500 hover:bg-red-100' :
                    key ? 'bg-gray-100 hover:bg-gray-200 text-gray-800 active:bg-gray-300' :
                    'invisible'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            <button onClick={() => setShowModal(false)} className="w-full text-gray-400 text-sm py-2">
              キャンセル
            </button>
          </div>
        </div>
      )}
    </main>
  )
}
