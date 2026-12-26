import type { Club } from "@/types/models"

/** 色覚の違いでも見分けられることを検証済みの並び。順番を変えない */
export const SERIES = ["#1a7a48", "#2a78d6", "#c2570c", "#7a4fc0"]
export const OTHER_SERIES = "#6b756e"
/** 色はクラブに固定する。絞り込んでも変わらない */
export const clubColor = (clubs: Club[], id: string) => SERIES[clubs.findIndex((c) => c.id === id)] ?? OTHER_SERIES
