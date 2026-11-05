import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_MODEL, TOGETHER_URL, chat, chatStream, sseParser, stripThinking } from './together.ts'

const config = { apiKey: 'secret-key', model: DEFAULT_MODEL }
const options = { system: 'Be brief.', prompt: 'Heart?', temperature: 0.2, maxTokens: 100, json: true }

test('chat sends a bearer key, the GLM model, JSON mode, and no thinking', async () => {
  let sent: { url: string; init: RequestInit } | null = null
  const fetcher = (async (url: string, init: RequestInit) => {
    sent = { url, init }
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }))
  }) as typeof fetch
  assert.equal(await chat(config, options, fetcher), '{"ok":true}')
  assert.equal(sent!.url, TOGETHER_URL)
  assert.equal((sent!.init.headers as Record<string, string>).Authorization, 'Bearer secret-key')
  const body = JSON.parse(String(sent!.init.body))
  assert.equal(body.model, 'zai-org/GLM-5.3')
  assert.deepEqual(body.response_format, { type: 'json_object' })
  assert.deepEqual(body.reasoning, { enabled: false })
  assert.equal(body.messages[0].content, 'Be brief.')
})

test('an API error surfaces its message', async () => {
  const fetcher = (async () => new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), { status: 401 })) as typeof fetch
  await assert.rejects(chat(config, options, fetcher), /Invalid API key/)
})

test('think tags are dropped from a whole answer', () => {
  assert.equal(stripThinking('<think>hmm</think>\nThe heart.'), 'The heart.')
  assert.equal(stripThinking('<think>unfinished'), '')
})

test('the SSE parser joins events split across chunks', () => {
  const parse = sseParser()
  assert.deepEqual(parse('data: {"choices":[{"delta":{"content":"Lo"}}]}\n\ndata: {"choi'), ['Lo'])
  assert.deepEqual(parse('ces":[{"delta":{"content":"cation"}}]}\n\ndata: [DONE]\n\n'), ['cation'])
})

test('a stream yields only the answer text', async () => {
  const events = [
    'data: {"choices":[{"delta":{"content":"<think>plan"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"</think>Location"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":" first."}}]}\n\ndata: [DONE]\n\n',
  ]
  const fetcher = (async () => new Response(new ReadableStream({
    start(controller) {
      for (const event of events) controller.enqueue(new TextEncoder().encode(event))
      controller.close()
    },
  }))) as typeof fetch
  let text = ''
  for await (const piece of chatStream(config, options, fetcher)) text += piece
  assert.equal(text, 'Location first.')
})
