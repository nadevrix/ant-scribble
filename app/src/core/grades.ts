// Grades: what is already earned and what is still needed to pass.
import type { Subject } from './types.ts'

export interface Standing {
  /** Points of the final grade already earned, on the scale of the subject */
  earned: number
  /** Part of the subject that has no grade yet, 0 to 100 */
  left: number
  /** Average needed in what is left to pass, on the same scale. Null when nothing is left. */
  need: number | null
  state: 'empty' | 'passed' | 'possible' | 'hard' | 'closed'
}

/** How much is needed in what is left to pass. The question every student asks, answered without an AI. */
export function standing(subject: Subject): Standing {
  const graded = subject.grades.filter((g) => g.weight > 0)
  const weight = Math.min(
    100,
    graded.reduce((sum, g) => sum + g.weight, 0),
  )
  const earned = graded.reduce((sum, g) => sum + (g.score * g.weight) / 100, 0)
  const left = 100 - weight
  if (!graded.length) return { earned: 0, left: 100, need: subject.pass, state: 'empty' }
  if (earned >= subject.pass) return { earned, left, need: 0, state: 'passed' }
  if (left <= 0) return { earned, left: 0, need: null, state: 'closed' }
  const need = ((subject.pass - earned) * 100) / left
  return {
    earned,
    left,
    need,
    state: need > subject.max ? 'closed' : need > subject.max * 0.85 ? 'hard' : 'possible',
  }
}

export const short = (n: number) => String(Math.round(n * 10) / 10)
