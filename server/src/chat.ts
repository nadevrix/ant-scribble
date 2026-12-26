// What the app may send as a conversation. Every block is built again from its known fields, so nothing else
// (images, files, cache marks, server tools) can travel inside it and be paid by us.
import type Anthropic from '@anthropic-ai/sdk'

export class BadRequest extends Error {}

type Raw = Record<string, unknown>
const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function word(value: unknown): string {
  if (typeof value !== 'string') throw new BadRequest('messages')
  return value
}

function block(raw: unknown): Anthropic.ContentBlockParam {
  if (!isObject(raw)) throw new BadRequest('messages')
  switch (raw.type) {
    case 'text':
      return { type: 'text', text: word(raw.text) }
    case 'thinking':
      return { type: 'thinking', thinking: word(raw.thinking), signature: word(raw.signature) }
    case 'redacted_thinking':
      return { type: 'redacted_thinking', data: word(raw.data) }
    case 'tool_use':
      if (!isObject(raw.input)) throw new BadRequest('messages')
      return { type: 'tool_use', id: word(raw.id), name: word(raw.name), input: raw.input }
    case 'tool_result':
      return { type: 'tool_result', tool_use_id: word(raw.tool_use_id), content: word(raw.content) }
    default:
      throw new BadRequest('messages')
  }
}

export function conversation(messages: unknown): Anthropic.MessageParam[] {
  if (!Array.isArray(messages) || !messages.length || messages.length > 60) throw new BadRequest('messages')
  if (JSON.stringify(messages).length > 120_000) throw new BadRequest('The conversation is too long')
  return messages.map((message) => {
    if (!isObject(message) || (message.role !== 'user' && message.role !== 'assistant')) {
      throw new BadRequest('messages')
    }
    const { role, content } = message
    return { role, content: Array.isArray(content) ? content.map(block) : word(content) }
  })
}
