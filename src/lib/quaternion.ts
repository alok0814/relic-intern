import type { Quaternion, Vec3 } from "@/types/motion"

export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z
export const norm = (v: Vec3) => Math.hypot(v.x, v.y, v.z)
export const scale = (v: Vec3, k: number): Vec3 => ({ x: v.x * k, y: v.y * k, z: v.z * k })
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })

export const multiply = (a: Quaternion, b: Quaternion): Quaternion => ({
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
})
export const conjugate = (q: Quaternion): Quaternion => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z })

export function fromAxisAngle(axis: Vec3, angle: number): Quaternion {
  const s = Math.sin(angle / 2)
  return { w: Math.cos(angle / 2), x: axis.x * s, y: axis.y * s, z: axis.z * s }
}

export function rotateVec(q: Quaternion, v: Vec3): Vec3 {
  const t = scale(cross(q, v), 2)
  return add(add(v, scale(t, q.w)), cross(q, t))
}

/** 2つの姿勢のあいだの回転角（rad） */
export function angleBetween(a: Quaternion, b: Quaternion) {
  const d = multiply(conjugate(a), b)
  return 2 * Math.atan2(Math.hypot(d.x, d.y, d.z), Math.abs(d.w))
}

/** 直交する3軸（端末の x, y, z が向く先）から姿勢を作る */
export function fromBasis(x: Vec3, y: Vec3, z: Vec3): Quaternion {
  const t = x.x + y.y + z.z
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2
    return { w: s / 4, x: (y.z - z.y) / s, y: (z.x - x.z) / s, z: (x.y - y.x) / s }
  }
  if (x.x > y.y && x.x > z.z) {
    const s = Math.sqrt(1 + x.x - y.y - z.z) * 2
    return { w: (y.z - z.y) / s, x: s / 4, y: (y.x + x.y) / s, z: (z.x + x.z) / s }
  }
  if (y.y > z.z) {
    const s = Math.sqrt(1 + y.y - x.x - z.z) * 2
    return { w: (z.x - x.z) / s, x: (y.x + x.y) / s, y: s / 4, z: (z.y + y.z) / s }
  }
  const s = Math.sqrt(1 + z.z - x.x - y.y) * 2
  return { w: (x.y - y.x) / s, x: (z.x + x.z) / s, y: (z.y + y.z) / s, z: s / 4 }
}

export function slerp(a: Quaternion, b: Quaternion, t: number): Quaternion {
  let d = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z
  const sign = d < 0 ? -1 : 1
  d = Math.abs(d)
  let ka = 1 - t
  let kb = t
  if (d < 0.9995) {
    const th = Math.acos(d)
    ka = Math.sin((1 - t) * th) / Math.sin(th)
    kb = Math.sin(t * th) / Math.sin(th)
  }
  kb *= sign
  const q = { w: a.w * ka + b.w * kb, x: a.x * ka + b.x * kb, y: a.y * ka + b.y * kb, z: a.z * ka + b.z * kb }
  const n = Math.hypot(q.w, q.x, q.y, q.z)
  return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n }
}
