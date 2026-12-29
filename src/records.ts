import type { Level, RecordsData } from './content.ts'
export function read<T>(key: string, def: T): T {
  try {
    return { ...def, ...JSON.parse(localStorage.getItem('s07:' + key) || '{}') }
  } catch {
    return def
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('s07:' + key, JSON.stringify(value))
  } catch {
    /* Keep session state if storage is disabled. */
  }
}
export function updateRecord(
  old: RecordsData,
  level: Level,
  elapsed: number,
): RecordsData {
  if ((old.best[level] ?? Infinity) <= elapsed) return old
  return { ...old, best: { ...old.best, [level]: elapsed } }
}
