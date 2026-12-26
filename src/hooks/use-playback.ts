import { useCallback, useEffect, useRef, useState } from "react"

/** 3Dとグラフで共有する再生位置（ミリ秒）。from〜to を動く */
export function usePlayback(from: number, to: number) {
  const [time, setTime] = useState(from)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const timeRef = useRef(from)

  const seek = useCallback((t: number) => {
    timeRef.current = t
    setTime(t)
  }, [])

  useEffect(() => {
    setPlaying(false)
    seek(from)
  }, [from, to, seek])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const next = timeRef.current + (now - last) * speed
      last = now
      if (next >= to) {
        seek(to)
        setPlaying(false)
        return
      }
      seek(next)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, to, seek])

  const toggle = useCallback(() => {
    if (!playing && timeRef.current >= to) seek(from)
    setPlaying((p) => !p)
  }, [playing, from, to, seek])

  return {
    time, playing, speed, setSpeed, toggle,
    seek: useCallback((t: number) => {
      setPlaying(false)
      seek(t)
    }, [seek]),
    from, to,
  }
}
export type Playback = ReturnType<typeof usePlayback>
