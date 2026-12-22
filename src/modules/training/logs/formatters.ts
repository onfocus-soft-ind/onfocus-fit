import { formatSideReps } from '@/modules/training/exercises'
import { formatSec } from '@/lib/date'
import type { SetLog } from '@/payload-types'

export const formatSetLogSummary = (set: SetLog): string => {
  const parts: string[] = []

  if (set.isBodyweight) {
    parts.push('Bodyweight')
  } else if (set.weightRight == null || set.weightRight === set.weightLeft) {
    if (set.weightLeft != null) parts.push(`${set.weightLeft} kg`)
  } else {
    if (set.weightLeft != null) parts.push(`L ${set.weightLeft} kg`)
    parts.push(`R ${set.weightRight} kg`)
  }

  if (set.distanceM != null) parts.push(`${set.distanceM} m`)
  if (set.durationSec != null) parts.push(formatSec(set.durationSec))

  const sideReps = set.repsRight == null ? set.repsLeft?.trim() : formatSideReps(set.repsLeft, set.repsRight)
  if (sideReps) parts.push(`× ${sideReps}`)
  if (set.rir) parts.push(`RIR ${set.rir}`)
  if (set.note) parts.push(set.note)

  return parts.length ? parts.join(' · ') : '—'
}
