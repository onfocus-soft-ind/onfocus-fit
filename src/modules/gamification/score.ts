/**
 * Pure gamification math. Everything is derived from records the app already
 * stores (completed workout logs, set logs, diary entries, body measurements),
 * so points can't be faked from the client and no schema change is needed.
 */

export const XP_RULES = {
  workout: 100,
  set: 5,
  meal: 20,
  measurement: 30,
  streakDay: 10,
} as const

/** Sessions per week the coach expects; drives the attendance percentage. */
export const EXPECTED_SESSIONS_PER_WEEK = 3
export const ATTENDANCE_WINDOW_DAYS = 28

export type ActivityInput = {
  workoutDays: string[] // ISO dates (YYYY-MM-DD), one per completed session
  setCount: number
  mealDays: string[] // one per meal diary entry
  measurementCount: number
  today: string // YYYY-MM-DD
}

export type Badge = { id: string; label: string; emoji: string; earned: boolean; hint: string }

export type PlayerStats = {
  xp: number
  level: number
  xpIntoLevel: number
  xpForNextLevel: number
  streak: number
  bestStreak: number
  workouts: number
  meals: number
  attendancePct: number
  sessionsInWindow: number
  expectedInWindow: number
  badges: Badge[]
}

const DAY_MS = 86_400_000
const dayNum = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS)

/** Level n needs 100·n² total XP: 0, 100, 400, 900… keeps early levels quick. */
export function levelFor(xp: number) {
  const level = Math.floor(Math.sqrt(xp / 100)) + 1
  const floor = 100 * (level - 1) ** 2
  const next = 100 * level ** 2
  return { level, xpIntoLevel: xp - floor, xpForNextLevel: next - floor }
}

/** Current streak (alive if the last active day is today or yesterday) and best streak. */
export function streaks(activeDays: string[], today: string) {
  const days = [...new Set(activeDays.map(dayNum))].sort((a, b) => a - b)
  let best = 0
  let run = 0
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1
    best = Math.max(best, run)
  }
  const last = days.at(-1)
  const alive = last !== undefined && dayNum(today) - last <= 1
  return { current: alive ? run : 0, best }
}

export function scorePlayer(input: ActivityInput): PlayerStats {
  const { current, best } = streaks([...input.workoutDays, ...input.mealDays], input.today)
  const xp =
    input.workoutDays.length * XP_RULES.workout +
    input.setCount * XP_RULES.set +
    input.mealDays.length * XP_RULES.meal +
    input.measurementCount * XP_RULES.measurement +
    best * XP_RULES.streakDay

  const windowStart = dayNum(input.today) - ATTENDANCE_WINDOW_DAYS + 1
  const sessionsInWindow = input.workoutDays.filter((d) => dayNum(d) >= windowStart).length
  const expectedInWindow = (EXPECTED_SESSIONS_PER_WEEK * ATTENDANCE_WINDOW_DAYS) / 7
  const attendancePct = Math.min(100, Math.round((sessionsInWindow / expectedInWindow) * 100))

  const workouts = input.workoutDays.length
  const meals = input.mealDays.length
  const badges: Badge[] = [
    { id: 'first', emoji: '🏁', label: 'First Rep', hint: 'Finish your first workout', earned: workouts >= 1 },
    { id: 'ten', emoji: '💪', label: 'Ten Down', hint: 'Finish 10 workouts', earned: workouts >= 10 },
    { id: 'streak3', emoji: '🔥', label: 'On Fire', hint: '3-day streak', earned: best >= 3 },
    { id: 'streak7', emoji: '⚡', label: 'Unstoppable', hint: '7-day streak', earned: best >= 7 },
    { id: 'meals', emoji: '🥗', label: 'Fuel Tracker', hint: 'Log 15 meals', earned: meals >= 15 },
    { id: 'volume', emoji: '🏋️', label: 'Volume King', hint: 'Log 100 sets', earned: input.setCount >= 100 },
    { id: 'attend', emoji: '📅', label: 'Never Miss', hint: '90%+ attendance (4 weeks)', earned: attendancePct >= 90 },
    { id: 'measure', emoji: '📏', label: 'Check-in', hint: 'Log a body measurement', earned: input.measurementCount >= 1 },
  ]

  return {
    xp,
    ...levelFor(xp),
    streak: current,
    bestStreak: best,
    workouts,
    meals,
    attendancePct,
    sessionsInWindow,
    expectedInWindow,
    badges,
  }
}
