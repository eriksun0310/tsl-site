// 進度存在瀏覽器 localStorage。間隔重複用簡單的 Leitner 盒子：已會→盒子+1，再練→回到盒子 0。
import { useSyncExternalStore } from 'react'

export type Rec = { box: number; due: string; status: 'known' | 'practice'; seen: number }
type State = Record<string, Rec>
const KEY = 'tsl-personal-learn-v1'
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32] // 各盒子相隔幾天再複習

const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => day()
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return day(d) }

let state: State = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } })()
const subs = new Set<() => void>()
const emit = () => { localStorage.setItem(KEY, JSON.stringify(state)); subs.forEach((f) => f()) }

export function mark(id: string, ok: boolean) {
  const prev = state[id]
  const box = ok ? Math.min(INTERVALS.length - 1, (prev?.box ?? 0) + 1) : 0
  state = { ...state, [id]: { box, due: ok ? addDays(INTERVALS[box]) : today(), status: ok ? 'known' : 'practice', seen: (prev?.seen ?? 0) + 1 } }
  emit()
}
export function clearMark(id: string) { const { [id]: _, ...rest } = state; state = rest; emit() }
export function resetAll() { state = {}; emit() }
export function exportJson() { return JSON.stringify(state) }
export function importJson(s: string) { state = JSON.parse(s); emit() }

export function useProgress(): State {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)
}
export const dueIds = (st: State) => Object.entries(st).filter(([, r]) => r.due <= today()).sort((a, b) => a[1].box - b[1].box).map(([id]) => id)
