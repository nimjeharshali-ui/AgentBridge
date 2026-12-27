import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GeminiProxyError,
  requestGeminiChatCompletion,
  validateGeminiEventStream,
} from './geminiOpenAiProxy';

const requestBody = {
  model: 'client-selected-model',
  messages: [{ role: 'user', content: 'Hello' }],
};

function signal() {
  return new AbortController().signal;
}

test('forwards valid chat requests to Gemini with the server key and configured model', async () => {
  let receivedUrl = '';
  const receivedHeaders: Headers[] = [];
  let receivedBody: Record<string, unknown> | null = null;
  const response = new Response('data: {"model":"gemini-helium","choices":[{"delta":{"content":"Hello"}}]}\n\n', {
    headers: { 'Content-Type': 'text/event-stream' },
  });

  const upstream = await requestGeminiChatCompletion(requestBody, {
    apiKey: 'server-only-key',
    model: 'gemini-helium',
    signal: signal(),
    fetchImpl: async (input, init) => {
      receivedUrl = String(input);
      receivedHeaders.push(new Headers(init?.headers));
      receivedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return response;
    },
  });

  assert.equal(receivedUrl, 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
  assert.equal(receivedHeaders[0]?.get('authorization'), 'Bearer server-only-key');
  assert.deepEqual(receivedBody, {
    model: 'gemini-helium',
    messages: requestBody.messages,
    stream: true,
  });
  assert.equal(upstream, response);
});

test('does not make a provider request when the server key is missing', async () => {
  let called = false;

  await assert.rejects(
    requestGeminiChatCompletion(requestBody, {
      apiKey: ' ',
      model: 'gemini-helium',
      signal: signal(),
      fetchImpl: async () => {
        called = true;
        return new Response();
      },
    }),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.status === 503 &&
      error.code === 'KEY_MISSING'
  );
  assert.equal(called, false);
});

test('rejects malformed chat requests and invalid provider responses', async () => {
  await assert.rejects(
    requestGeminiChatCompletion({ messages: [{ role: 'attacker', content: 'Hi' }] }, {
      apiKey: 'server-only-key',
      model: 'gemini-helium',
      signal: signal(),
      fetchImpl: async () => new Response(),
    }),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.status === 400 &&
      error.code === 'INVALID_REQUEST'
  );

  await assert.rejects(
    requestGeminiChatCompletion(requestBody, {
      apiKey: 'server-only-key',
      model: 'gemini-helium',
      signal: signal(),
      fetchImpl: async () => new Response('not an event stream', {
        headers: { 'Content-Type': 'application/json' },
      }),
    }),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.status === 502 &&
      error.code === 'INVALID_PROVIDER_RESPONSE'
  );
});

test('maps quota and timeout failures to explicit safe errors', async () => {
  await assert.rejects(
    requestGeminiChatCompletion(requestBody, {
      apiKey: 'server-only-key',
      model: 'gemini-helium',
      signal: signal(),
      fetchImpl: async () => new Response('', { status: 429 }),
    }),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.status === 429 &&
      error.code === 'RESOURCE_EXHAUSTED'
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    requestGeminiChatCompletion(requestBody, {
      apiKey: 'server-only-key',
      model: 'gemini-helium',
      signal: controller.signal,
      fetchImpl: async (_input, init) => {
        assert.equal(init?.signal?.aborted, true);
        throw new DOMException('Aborted', 'AbortError');
      },
    }),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.status === 504 &&
      error.code === 'REQUEST_TIMEOUT'
  );
});

test('rejects empty or incomplete model event streams', async () => {
  const invalidStream = new Response('', {
    headers: { 'Content-Type': 'text/event-stream' },
  }).body;
  assert.ok(invalidStream);
  await assert.rejects(
    new Response(validateGeminiEventStream(invalidStream)).text(),
    (error: unknown) =>
      error instanceof GeminiProxyError &&
      error.code === 'INVALID_PROVIDER_RESPONSE'
  );

  const validStream = new Response(
    'data: {"model":"gemini-helium","choices":[{"delta":{"content":"Hello"}}]}\n\ndata: [DONE]\n\n',
    { headers: { 'Content-Type': 'text/event-stream' } }
  ).body;
  assert.ok(validStream);
  const forwarded = await new Response(validateGeminiEventStream(validStream)).text();
  assert.match(forwarded, /Hello/);
});
