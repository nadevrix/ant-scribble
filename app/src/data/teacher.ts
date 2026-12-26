// The conversation with the teacher. She gets the map and decides what to open; a whole note leaves the device only
// when she asks for it.
import { dateOf, dayOf, isDay, readTime } from '../core/dates.ts'
import { agendaOf, mapOf, noteForAgents, search } from '../core/map.ts'
import type { Kind, Message } from '../core/types.ts'
import { language, t } from '../words'
import { type Block, type ChatReply, call, type FormulaReply, ServerError, type SolveReply } from './server'
import { get, moveNotes, newId, set, undoable } from './store'

type Turn = { role: 'user' | 'assistant'; content: string | Block[] }
type Tool = (input: Record<string, string>) => Promise<{ answer: string; label: string }>

const TOOLS: Record<string, Tool> = {
  async open_note({ id }) {
    const note = get().notes[id]
    return { answer: note ? noteForAgents(note) : 'There is no note with that id.', label: note?.title ?? id }
  },
  async search_notes({ words }) {
    const found = search(Object.values(get().notes), words).slice(0, 6)
    const lines = found.map((n) => `(${n.id}) ${n.subject} > ${n.topic}: ${n.line || n.title}`)
    return { answer: lines.join('\n') || 'Nothing found.', label: words }
  },
  async solve({ statement }) {
    const { solution } = await call<SolveReply>('solve', { statement }, 170)
    return { answer: JSON.stringify(solution), label: '' }
  },
  async find_formula({ query }) {
    const { found } = await call<FormulaReply>('formula', { query })
    return {
      answer: found ? `From Wikipedia, "${found.title}", ${found.url}\n${found.text}` : 'Not found.',
      label: query,
    }
  },
  async add_event({ title, subject, kind, date, time }) {
    if (!isDay(date)) return { answer: 'That is not a real day. Ask the student which day it is.', label: '' }
    const id = newId('e')
    undoable(t('addedToCalendar'), () =>
      set((s) => ({
        events: [
          ...s.events,
          {
            id,
            title,
            subject,
            kind: kind as Kind,
            date,
            time: readTime(time),
            written: '',
            note: '',
            done: false,
            steps: [],
          },
        ],
      })),
    )
    const day = dateOf(date).toLocaleDateString(language(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    })
    return { answer: `Added for ${day} ${time}.`, label: title }
  },
  async move_note({ id, subject, topic }) {
    const note = get().notes[id]
    if (!note) return { answer: 'There is no note with that id.', label: id }
    undoable(t('moved'), () => moveNotes([id], subject, topic))
    return { answer: 'Moved.', label: `${note.title} → ${subject}` }
  },
}

export async function askTeacher(
  text: string,
  note?: string,
  onWork: (tool: string) => void = () => {},
): Promise<void> {
  const mine: Message = { id: newId('m'), role: 'user', text, at: Date.now(), uses: [] }
  const before = get()
    .messages.filter((m) => !m.problem)
    .slice(-10)
  set((s) => ({ messages: [...s.messages, mine] }))

  // The conversation has to start with the student, and two turns in a row of the same person become one.
  const turns: Turn[] = []
  const looking = note && get().notes[note] ? `[Looking at note ${note}]\n` : ''
  // Earlier answers travel as plain text. Without this line she believes she made them up, and apologizes for it.
  let used = ''
  for (const message of [...before, { ...mine, text: looking + text }]) {
    const role = message.role === 'user' ? 'user' : 'assistant'
    const content = role === 'user' ? used + message.text : message.text
    used = message.uses.length
      ? `[For your last answer you used ${message.uses.map((u) => `${u.tool} ${u.label.replace(/[[\]\n]/g, ' ').slice(0, 80)}`.trim()).join(', ')}]\n`
      : ''
    const last = turns.at(-1)
    if (last?.role === role) last.content = `${last.content}\n${content}`
    else if (last || role === 'user') turns.push({ role, content })
  }

  const now = new Date()
  const uses: Message['uses'] = []
  let said = ''
  try {
    // What she knows stays the same until she finishes answering, even if she adds a date on the way: Claude ties
    // its reasoning to the exact instructions it started with. The tool results already tell her what changed.
    const { notes, folders, events } = get()
    const known = {
      map: mapOf(Object.values(notes), folders),
      agenda: agendaOf(events, now),
      now: `${now.toLocaleDateString('en', { weekday: 'long' })} ${dayOf(now)} ${now.toTimeString().slice(0, 5)}`,
    }
    for (let round = 0; round < 6; round++) {
      const reply = await call<ChatReply>('chat', { messages: turns, ...known })
      said += reply.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
      if (reply.stop !== 'tool_use') break
      turns.push({ role: 'assistant', content: reply.content })
      const results: Block[] = []
      for (const block of reply.content) {
        if (block.type !== 'tool_use') continue
        onWork(block.name)
        let answer = 'That did not work. Tell the student and go on without it.'
        try {
          const done = await TOOLS[block.name]?.(block.input)
          if (done) {
            answer = done.answer
            uses.push({ tool: block.name, label: done.label })
          }
        } catch (error) {
          if (error instanceof ServerError && (error.code === 'offline' || error.code === 'limit'))
            throw error
        }
        results.push({ type: 'tool_result', tool_use_id: block.id, content: answer })
      }
      turns.push({ role: 'user', content: results })
      onWork('')
      if (said) said += '\n\n'
    }
    if (!said.trim()) throw new ServerError('failed')
    set((s) => ({
      messages: [...s.messages, { id: newId('m'), role: 'teacher', text: said.trim(), at: Date.now(), uses }],
    }))
  } catch (error) {
    const problem = error instanceof ServerError ? error.code : 'failed'
    if (!(error instanceof ServerError)) console.warn('teacher', error)
    set((s) => ({ messages: s.messages.map((m) => (m.id === mine.id ? { ...m, problem } : m)) }))
  }
}
