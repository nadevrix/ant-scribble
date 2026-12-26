// The shape of everything the notebook keeps.
export type Stage = 'read' | 'polish' | 'file'
export type Work = 'wait' | 'run' | 'done' | 'fail'
export type Verdict = 'right' | 'wrong' | 'incomplete' | 'unclear'

export interface Solution {
  kind: 'calculated' | 'explained'
  needs: string
  steps: { say: string; math: string }[]
  answer: string
  number: string
  how: string
  confirmed: boolean
}

export interface Comparison {
  verdict: Verdict
  line: string
  why: string
  fix: string
}

export interface Exercise {
  statement: string
  work: string
  answer: string
  state: Work
  solution?: Solution
  comparison?: Comparison
}

export interface Note {
  id: string
  title: string
  /** Markdown with LaTeX. [[ex:1]] marks the place of each exercise. */
  body: string
  /** The page as it was read, before the spelling was fixed. */
  original: string
  changes: { before: string; after: string }[]
  exercises: Exercise[]
  subject: string
  topic: string
  level: number
  /** What the teacher sees in the map. */
  line: string
  created: number
  opened: number
  stages: Record<Stage, Work>
  problem: string
  /** Where the student asked to put it */
  wish: string
  hasPhoto: boolean
  /** Text typed or pasted instead of a photo */
  typed: string
  /** The student changed it by hand: the ants no longer touch the text. */
  edited: boolean
}

export type Kind = 'exam' | 'homework' | 'project' | 'reading' | 'class' | 'other'

export interface Step {
  text: string
  minutes: number
  note: string
  done: boolean
}

export interface Event {
  id: string
  title: string
  subject: string
  kind: Kind
  /** YYYY-MM-DD, or empty while nobody has said which day it is */
  date: string
  /** HH:MM or empty */
  time: string
  /** The most likely day when it is not sure. The student confirms it. */
  guess?: string
  /** How the notebook said it */
  written: string
  note: string
  done: boolean
  steps: Step[]
}

export interface Grade {
  id: string
  name: string
  score: number
  /** Part of the final grade, from 0 to 100 */
  weight: number
}

export interface Subject {
  name: string
  max: number
  pass: number
  grades: Grade[]
}

export interface Folder {
  subject: string
  topic: string
}

export interface Message {
  id: string
  role: 'user' | 'teacher'
  text: string
  at: number
  /** What she did to answer: opened a note, used Python... */
  uses: { tool: string; label: string }[]
  problem?: string
}

export type Remind = 'all' | 'next' | 'priority' | 'none'

export interface Settings {
  lang: 'en' | 'es' | ''
  remind: Remind
  quietFrom: number
  quietTo: number
  max: number
  pass: number
  still: boolean
  welcomed: boolean
  /** Reminders were already offered. */
  asked: boolean
}
