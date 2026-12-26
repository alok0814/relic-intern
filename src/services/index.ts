import type {
  Club, Goal, GoalStatus, PracticeSession, Profile, SessionWithSwings, Swing, SwingDraft, SwingSamples,
} from "@/types/models"
import type { MotionSample } from "@/types/motion"
import { createSeed } from "./seed"
import { read, samplesKey, writeAll } from "./storage"

/**
 * 画面が使うデータ操作の窓口。Supabase へ移すときは、関数の名前と戻り値を
 * 変えずに中身だけを supabase-js の呼び出しへ置き換える。
 */

function ensureSeed() {
  if (read("version", 0) > 0) return
  const seed = createSeed()
  writeAll({
    ...recordEntries(seed),
    profile: seed.profile,
    clubs: seed.clubs,
    version: 1,
  })
}
const recordEntries = (seed: ReturnType<typeof createSeed>) => ({
  practice_sessions: seed.sessions,
  swings: seed.swings,
  goals: seed.goals,
  ...Object.fromEntries(seed.samples.map((s) => [samplesKey(s.swing_id), s])),
})
const table = <T>(name: string): T[] => {
  ensureSeed()
  return read<T[]>(name, [])
}

// --- profiles ---
export async function getProfile(): Promise<Profile> {
  ensureSeed()
  return read<Profile>("profile", null as never)
}
export async function updateProfile(patch: Partial<Omit<Profile, "id">>): Promise<Profile> {
  const profile = { ...(await getProfile()), ...patch }
  writeAll({ profile })
  return profile
}

// --- clubs ---
export async function listClubs(): Promise<Club[]> {
  return table<Club>("clubs")
}
export async function saveClub(input: Omit<Club, "id" | "user_id"> & { id?: string }): Promise<Club> {
  const clubs = await listClubs()
  const club: Club = { ...input, id: input.id ?? crypto.randomUUID(), user_id: (await getProfile()).id }
  writeAll({ clubs: clubs.some((c) => c.id === club.id) ? clubs.map((c) => (c.id === club.id ? club : c)) : [...clubs, club] })
  return club
}
export async function deleteClub(id: string): Promise<void> {
  if (table<Swing>("swings").some((s) => s.club_id === id)) {
    throw new Error("このクラブで振った記録があるため、削除できません。")
  }
  writeAll({ clubs: (await listClubs()).filter((c) => c.id !== id) })
}

// --- practice_sessions / swings / swing_samples ---
export async function listSessions(filter: { clubId?: string; since?: string } = {}): Promise<SessionWithSwings[]> {
  const swings = table<Swing>("swings")
  return table<PracticeSession>("practice_sessions")
    .filter((s) => !filter.since || Date.parse(s.started_at) >= Date.parse(filter.since))
    .map((s) => ({
      ...s,
      swings: swings.filter((w) => w.session_id === s.id && (!filter.clubId || w.club_id === filter.clubId)),
    }))
    .filter((s) => s.swings.length > 0)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
}
export async function getSwing(id: string): Promise<Swing | null> {
  return table<Swing>("swings").find((s) => s.id === id) ?? null
}
export async function getSwingSamples(swingId: string): Promise<MotionSample[]> {
  ensureSeed()
  return read<SwingSamples | null>(samplesKey(swingId), null)?.samples ?? []
}
export async function saveSession(drafts: SwingDraft[], note = ""): Promise<SessionWithSwings> {
  if (drafts.length === 0) throw new Error("保存するスイングがありません。")
  const user_id = (await getProfile()).id
  const session: PracticeSession = {
    id: crypto.randomUUID(),
    user_id,
    started_at: drafts[0].recorded_at,
    ended_at: new Date().toISOString(),
    note,
  }
  const added = drafts.map(({ samples, ...metrics }) => {
    const swing: Swing = { ...metrics, id: crypto.randomUUID(), session_id: session.id, user_id, note: "" }
    return { swing, samples }
  })
  const swings = added.map((a) => a.swing)
  writeAll({
    ...Object.fromEntries(
      added.map((a) => [samplesKey(a.swing.id), { swing_id: a.swing.id, user_id, samples: a.samples } satisfies SwingSamples]),
    ),
    swings: [...table<Swing>("swings"), ...swings],
    practice_sessions: [...table<PracticeSession>("practice_sessions"), session],
  })
  return { ...session, swings }
}
export async function updateSwingNote(id: string, note: string): Promise<void> {
  writeAll({ swings: table<Swing>("swings").map((s) => (s.id === id ? { ...s, note } : s)) })
}

// --- goals ---
export async function listGoals(): Promise<Goal[]> {
  return table<Goal>("goals")
}
export async function saveGoal(
  input: Pick<Goal, "metric" | "target_value" | "due_date"> & { id?: string; status?: GoalStatus },
): Promise<Goal> {
  const goals = await listGoals()
  const goal: Goal = {
    id: input.id ?? crypto.randomUUID(),
    user_id: (await getProfile()).id,
    metric: input.metric,
    target_value: input.target_value,
    due_date: input.due_date,
    status: input.status ?? "active",
  }
  writeAll({ goals: goals.some((g) => g.id === goal.id) ? goals.map((g) => (g.id === goal.id ? goal : g)) : [...goals, goal] })
  return goal
}
export async function deleteGoal(id: string): Promise<void> {
  writeAll({ goals: (await listGoals()).filter((g) => g.id !== id) })
}

// --- 記録の削除・復元 ---
export async function deleteAllRecords(): Promise<void> {
  writeAll({ ...emptySamples(), practice_sessions: [], swings: [], goals: [] })
}
/** クラブとプロフィールは残し、練習と目標だけをデモの内容へ戻す */
export async function restoreDemoData(): Promise<void> {
  const seed = createSeed()
  const clubs = await listClubs()
  const missing = seed.clubs.filter((c) => !clubs.some((x) => x.id === c.id))
  writeAll({ ...emptySamples(), ...recordEntries(seed), clubs: [...clubs, ...missing] })
}
const emptySamples = () => Object.fromEntries(table<Swing>("swings").map((s) => [samplesKey(s.id), undefined]))

// --- 端末ごとの設定（Supabase には保存しない） ---
export interface AppSettings {
  onboarded: boolean
  default_club_id: string | null
  demo_sample_rate_hz: number
}
export async function getSettings(): Promise<AppSettings> {
  return { onboarded: false, default_club_id: null, demo_sample_rate_hz: 25, ...read<Partial<AppSettings>>("settings", {}) }
}
export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const settings = { ...(await getSettings()), ...patch }
  writeAll({ settings })
  return settings
}
