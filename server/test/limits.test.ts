import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BadRequest, conversation } from '../src/chat.ts'
import { networkOf } from '../src/limits.ts'

test('a whole home shares one IPv6 network', () => {
  assert.equal(networkOf('2001:db8:aa:1::1'), networkOf('2001:0db8:00aa:0001:ffff:1:2:3'))
  assert.notEqual(networkOf('2001:db8:aa:1::1'), networkOf('2001:db8:aa:2::1'))
  assert.equal(networkOf('200.87.1.2'), '200.87.1.2')
})

test('the chat only lets known fields through', () => {
  const [message] = conversation([
    { role: 'user', extra: 1, content: [{ type: 'text', text: 'hi', cache_control: { type: 'ephemeral' } }] },
  ])
  assert.deepEqual(message, { role: 'user', content: [{ type: 'text', text: 'hi' }] })
  const smuggled = { type: 'tool_result', tool_use_id: 'a', content: [{ type: 'image', source: {} }] }
  for (const content of [[smuggled], [{ type: 'image' }], [{ type: 'server_tool_use' }], 5]) {
    assert.throws(() => conversation([{ role: 'user', content }]), BadRequest)
  }
  assert.throws(() => conversation([{ role: 'system', content: 'x' }]), BadRequest)
  assert.throws(() => conversation([]), BadRequest)
})
