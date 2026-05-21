export type DriverStatus =
  | 'unconfirmed'
  | 'confirmed'
  | 'loading_complete'
  | 'departed'
  | 'arrived'
  | 'completed'
  | 'delayed'
  | 'trouble'
  | 'reported'

export const STATUS_LABELS: Record<DriverStatus, string> = {
  unconfirmed: '未確認',
  confirmed: '確認済',
  loading_complete: '積込完了',
  departed: '出発済',
  arrived: '到着済',
  completed: '完了',
  delayed: '遅延',
  trouble: 'トラブル',
  reported: '連絡済',
}

export const STATUS_COLORS: Record<DriverStatus, string> = {
  unconfirmed: 'bg-red-100 text-red-800 border-red-300',
  confirmed: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  loading_complete: 'bg-blue-100 text-blue-800 border-blue-300',
  departed: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  arrived: 'bg-purple-100 text-purple-800 border-purple-300',
  completed: 'bg-green-100 text-green-800 border-green-300',
  delayed: 'bg-orange-100 text-orange-800 border-orange-300',
  trouble: 'bg-red-200 text-red-900 border-red-400',
  reported: 'bg-gray-100 text-gray-800 border-gray-300',
}

export const DELAY_REASONS = [
  '渋滞',
  '積込待ち',
  '荷待ち',
  '事故渋滞',
  '客先待機',
  '車両トラブル',
  'その他',
]

export interface RouteLog {
  status: string
  time: string
  comment?: string
  delay_reason?: string
}

export interface Route {
  sequence: number
  from: string
  to: string
  completed?: boolean
  status?: string
  logs?: RouteLog[]
}

export interface Driver {
  id: string
  name: string
  vehicle_number: string
  is_active: boolean
  created_at: string
}

export interface DispatchSession {
  id: string
  date: string
  raw_text: string
  admin_notes: string | null
  created_at: string
}

export interface Assignment {
  id: string
  session_id: string
  driver_id: string | null
  vehicle_number: string
  driver_name: string
  routes: Route[]
  status: DriverStatus
  confirmed_at: string | null
  departed_at: string | null
  arrived_at: string | null
  completed_at: string | null
  created_at: string
  drivers?: Driver
  dispatch_sessions?: DispatchSession
}

export interface StatusLog {
  id: string
  assignment_id: string
  status: DriverStatus
  comment: string | null
  delay_reason: string | null
  photo_url: string | null
  timestamp: string
}
