/**
 * localStorage を読み書きする唯一の場所。Supabase に移すと不要になる。
 * 時系列は大きいので、スイングごとに別のキーへ保存する。
 */
const PREFIX = "clubsense:"

export function read<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(PREFIX + key)
  return raw === null ? fallback : (JSON.parse(raw) as T)
}

export class StorageFullError extends Error {
  constructor() {
    super("保存できる容量がいっぱいです。設定の「記録の削除」で古い記録を消してから、もう一度お試しください。")
  }
}

/** 全部書けるか、何も変わらないかのどちらかにする。undefined はキーの削除 */
export function writeAll(entries: Record<string, unknown>) {
  const before = Object.keys(entries).map((k) => [PREFIX + k, localStorage.getItem(PREFIX + k)] as const)
  try {
    for (const [k, v] of Object.entries(entries)) {
      if (v === undefined) localStorage.removeItem(PREFIX + k)
      else localStorage.setItem(PREFIX + k, JSON.stringify(v))
    }
  } catch {
    for (const [k] of before) localStorage.removeItem(k)
    for (const [k, v] of before) if (v !== null) localStorage.setItem(k, v)
    throw new StorageFullError()
  }
}

export const samplesKey = (swingId: string) => `swing_samples:${swingId}`
