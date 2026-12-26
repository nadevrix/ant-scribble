// The only file that talks to Claude. Every agent goes through `ask`, so cost, time limits and stop reasons
// are handled in one place.
import Anthropic from '@anthropic-ai/sdk'

export const MODEL = 'claude-haiku-5-5'
const PYTHON = { type: 'code_execution_20260521', name: 'code_execution' } as const

// Micro-dollars per token, which is the same number as dollars per million tokens.
const PRICE = { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 }

export type Effort = 'low' | 'medium' | 'high'
export type Json = Record<string, unknown>

export interface Ask {
  system: string
  /** Changes from call to call but repeats inside one conversation, such as the student's map. */
  context?: string
  messages: Anthropic.MessageParam[]
  schema?: Json
  tools?: Anthropic.Tool[]
  python?: boolean
  effort?: Effort
  maxTokens?: number
  timeoutMs?: number
}

export interface Answer {
  text: string
  content: Anthropic.ContentBlock[]
  stop: string | null
  /** What Python printed, one entry per run that ended without an error. */
  printed: string[]
}

/** One per request. Everything it spends lands in `spent`, also when a call fails halfway. */
export interface Claude {
  key: string
  /** Micro-dollars */
  spent: number
  /** A call never came back, so nobody knows what it cost: the money set aside is not returned. */
  unknown: boolean
}

export class AgentError extends Error {
  code: 'refused' | 'too_long' | 'timeout' | 'busy' | 'failed'
  constructor(code: AgentError['code'], message: string) {
    super(message)
    this.code = code
  }
}

export function costOf(usage: Anthropic.Usage): number {
  return (
    usage.input_tokens * PRICE.input +
    usage.output_tokens * PRICE.output +
    (usage.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * PRICE.cacheRead
  )
}

export function printedBy(content: Anthropic.ContentBlock[]): string[] {
  const out: string[] = []
  for (const block of content) {
    if (block.type !== 'bash_code_execution_tool_result') continue
    const result = block.content
    if (result.type === 'bash_code_execution_result' && result.return_code === 0) out.push(result.stdout)
  }
  return out
}

export async function ask(claude: Claude, request: Ask): Promise<Answer> {
  const client = new Anthropic({
    apiKey: claude.key,
    // A hidden retry would be a hidden cost: whoever calls decides if it is worth trying again.
    maxRetries: 0,
    timeout: request.timeoutMs ?? 60_000,
  })
  const system: Anthropic.TextBlockParam[] = [{ type: 'text', text: request.system }]
  if (request.context) {
    system.push({ type: 'text', text: request.context, cache_control: { type: 'ephemeral' } })
  }
  const messages = [...request.messages]
  const content: Anthropic.ContentBlock[] = []
  let container: string | undefined
  let stop: string | null = null

  // `pause_turn` means Claude is still working with Python: hand the turn back and let it go on.
  for (let turn = 0; turn < 4; turn++) {
    const tools: Anthropic.ToolUnion[] = [...(request.tools ?? []), ...(request.python ? [PYTHON] : [])]
    let reply: Anthropic.Message
    try {
      reply = await client.messages.create({
        model: MODEL,
        max_tokens: request.maxTokens ?? 4000,
        system,
        messages,
        ...(tools.length ? { tools } : {}),
        ...(container ? { container } : {}),
        output_config: {
          effort: request.effort ?? 'low',
          ...(request.schema ? { format: { type: 'json_schema' as const, schema: request.schema } } : {}),
        },
      })
    } catch (error) {
      if (error instanceof Anthropic.APIConnectionError) {
        claude.unknown = true
        throw new AgentError('timeout', 'Took too long')
      }
      if (error instanceof Anthropic.RateLimitError) throw new AgentError('busy', 'Too many requests')
      if (error instanceof Anthropic.APIError) {
        console.error('claude', error.status, error.message)
        throw new AgentError(error.status === 529 ? 'busy' : 'failed', 'Claude did not answer')
      }
      throw error
    }
    claude.spent += costOf(reply.usage)
    content.push(...reply.content)
    stop = reply.stop_reason
    if (stop !== 'pause_turn') break
    messages.push({ role: 'assistant', content: reply.content })
    container = reply.container?.id
  }

  if (stop === 'refusal') throw new AgentError('refused', 'Claude declined this one')
  if (stop === 'max_tokens') throw new AgentError('too_long', 'The answer did not fit')

  const texts = content.filter((block) => block.type === 'text').map((block) => block.text)
  // With Python in the middle, the JSON is always in the last text block.
  const text = request.schema ? (texts.at(-1) ?? '') : texts.join('')
  return { text, content, stop, printed: printedBy(content) }
}

export async function askJson<T>(
  claude: Claude,
  request: Ask & { schema: Json },
): Promise<Answer & { data: T }> {
  const answer = await ask(claude, request)
  try {
    return { ...answer, data: JSON.parse(answer.text) as T }
  } catch {
    throw new AgentError('failed', 'The answer was not valid JSON')
  }
}

/** Shorthand for the strict schemas used by the agents: every property is required. */
export function object(properties: Json): Json {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false }
}
export const list = (items: Json): Json => ({ type: 'array', items })
export const str = (description: string): Json => ({ type: 'string', description })
export const oneOf = (values: string[], description: string): Json => ({
  type: 'string',
  enum: values,
  description,
})
export const flag = (description: string): Json => ({ type: 'boolean', description })
