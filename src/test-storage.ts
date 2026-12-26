/** テスト用のメモリ上の localStorage */
export function installMemoryStorage(limit = Infinity) {
  const map = new Map<string, string>()
  const storage = {
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const used = [...map].reduce((n, [key, val]) => n + (key === k ? 0 : val.length), 0)
      if (used + v.length > limit) throw new DOMException("full", "QuotaExceededError")
      map.set(k, v)
    },
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  } as Storage
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
  return storage
}
