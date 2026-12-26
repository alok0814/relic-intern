import { useCallback, useEffect, useState } from "react"

/** services の非同期関数を呼び、結果を持つ。deps が変わると読み直す */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState<Error>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let current = true
    load().then(
      (d) => {
        if (!current) return
        setData(d)
        setError(undefined)
      },
      (e: Error) => current && setError(e),
    )
    return () => {
      current = false
    }
    // load は毎回新しい関数になるため、deps だけで読み直しを決める
  }, [...deps, version])

  return { data, error, reload: useCallback(() => setVersion((v) => v + 1), []) }
}
