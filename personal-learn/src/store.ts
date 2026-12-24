// 進度存在瀏覽器 localStorage。間隔重複用簡單的 Leitner 盒子：已會→盒子+1，再練→回到盒子 0。
import { useSyncExternalStore } from 'react'

export type Rec = { box: number; due: string; status: 'known' | 'practice'; seen: number }
type State = Record<string, Rec>
const KEY = 'tsl-personal-learn-v1'
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32] // 各盒子相隔幾天再複習

const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => day()
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return day(d) }

/** 下次複習日講成人話；過期的也算今天 */
export function dueLabel(due: string): string {
  // 兩邊都當 UTC 午夜相減，避免日光節約時間讓天數不是整數
  const n = (Date.parse(due) - Date.parse(today())) / 86400000
  return n <= 0 ? '今天會再複習' : n === 1 ? '明天再複習' : `${n} 天後再複習`
}

/** 解析並驗證進度內容；不是進度格式就丟出錯誤。匯入與啟動讀檔共用。 */
function parseState(s: string): State {
  const data: unknown = JSON.parse(s)
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
  const isRec = (r: unknown) => isObj(r) && Number.isFinite(r.box) && Number.isFinite(r.seen) &&
    typeof r.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.due) && (r.status === 'known' || r.status === 'practice')
  if (!isObj(data) || !Object.values(data).every(isRec)) throw new Error('不是備份內容')
  return data as State
}

let state: State = (() => { try { return parseState(localStorage.getItem(KEY) ?? '{}') } catch { return {} } })()
const subs = new Set<() => void>()
const emit = () => { localStorage.setItem(KEY, JSON.stringify(state)); subs.forEach((f) => f()) }

export function mark(id: string, ok: boolean) {
  const prev = state[id]
  // 匯入的盒子號碼可能是小數或負數，先收進有效範圍
  const box = ok ? Math.max(1, Math.min(INTERVALS.length - 1, Math.floor(prev?.box ?? 0) + 1)) : 0
  state = { ...state, [id]: { box, due: ok ? addDays(INTERVALS[box]) : today(), status: ok ? 'known' : 'practice', seen: (prev?.seen ?? 0) + 1 } }
  emit()
}
/** 把仍是「再練」的詞改排明天 */
export function postpone(ids: string[]) {
  const next = { ...state }
  for (const id of ids) if (next[id]?.status === 'practice') next[id] = { ...next[id], due: addDays(1) }
  state = next
  emit()
}
/**
 * 今日複習答一題，回傳更新後的佇列。
 * 「再練」的詞在同一輪最後再排一次（每詞只重排一次）；整輪答完後，仍是「再練」的詞改排明天。
 */
export function answerReview(queue: string[], k: number, ok: boolean): string[] {
  const id = queue[k]
  mark(id, ok)
  const next = !ok && queue.indexOf(id) === k ? [...queue, id] : queue
  if (k + 1 >= next.length) postpone(next)
  return next
}
export function clearMark(id: string) { const { [id]: _, ...rest } = state; state = rest; emit() }
export function resetAll() { state = {}; emit() }
export function exportJson() { return JSON.stringify(state) }
export function importJson(s: string) { state = parseState(s); emit() }

export function useProgress(): State {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
}
export const dueIds = (st: State) => Object.entries(st).filter(([, r]) => r.due <= today()).sort((a, b) => a[1].box - b[1].box).map(([id]) => id)
