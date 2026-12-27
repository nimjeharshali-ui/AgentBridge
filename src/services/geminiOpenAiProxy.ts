export class GeminiProxyError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'GeminiProxyError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateChatRequest(body: unknown): asserts body is Record<string, unknown> & {
  messages: Array<Record<string, unknown>>;
  tools?: unknown[];
  tool_choice?: unknown;
} {
  if (!isRecord(body) || !Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 48) {
    throw new GeminiProxyError(400, 'INVALID_REQUEST', 'The model request must include between 1 and 48 messages.');
  }

  for (const message of body.messages) {
    if (
      !isRecord(message) ||
      !['system', 'user', 'assistant', 'tool'].includes(String(message.role)) ||
      (message.content !== undefined &&
        message.content !== null &&
        typeof message.content !== 'string' &&
        !Array.isArray(message.content))
    ) {
      throw new GeminiProxyError(400, 'INVALID_REQUEST', 'The model request contains an invalid chat message.');
    }
  }

  if (body.tools !== undefined && (!Array.isArray(body.tools) || body.tools.length > 32)) {
    throw new GeminiProxyError(400, 'INVALID_REQUEST', 'The model request contains an invalid tool list.');
  }
}

function upstreamError(status: number): GeminiProxyError {
  if (status === 401 || status === 403) {
    return new GeminiProxyError(502, 'PROVIDER_AUTH_FAILED', 'Gemini rejected the server credentials. Check GEMINI_API_KEY.');
  }
  if (status === 408) {
    return new GeminiProxyError(504, 'REQUEST_TIMEOUT', 'Gemini did not respond before the request timed out.');
  }
  if (status === 429) {
    return new GeminiProxyError(429, 'RESOURCE_EXHAUSTED', 'The Gemini API quota or rate limit was reached.');
  }
  if (status === 400 || status === 404) {
    return new GeminiProxyError(502, 'PROVIDER_REJECTED_REQUEST', 'Gemini rejected the model request or selected model.');
  }
  return new GeminiProxyError(502, 'PROVIDER_UNAVAILABLE', 'The Gemini model provider is temporarily unavailable.');
}

export async function requestGeminiChatCompletion(
  body: unknown,
  options: {
    apiKey: string;
    model: string;
    signal: AbortSignal;
    fetchImpl?: typeof fetch;
  }
): Promise<Response> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new GeminiProxyError(503, 'KEY_MISSING', 'The server has no Gemini API key configured.');
  }
  validateChatRequest(body);

  const requestBody: Record<string, unknown> = {
    model: options.model,
    messages: body.messages,
    stream: true,
  };
  if (body.tools !== undefined) {
    requestBody.tools = body.tools;
    requestBody.tool_choice = body.tool_choice ?? 'auto';
  }

  let upstream: Response;
  try {
    upstream = await (options.fetchImpl ?? fetch)(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: options.signal,
      }
    );
  } catch (error) {
    if (options.signal.aborted || (isRecord(error) && error.name === 'AbortError')) {
      throw new GeminiProxyError(504, 'REQUEST_TIMEOUT', 'The Gemini request timed out. Please try again.');
    }
    throw new GeminiProxyError(502, 'PROVIDER_UNAVAILABLE', 'Could not connect to the Gemini model provider.');
  }

  if (!upstream.ok) {
    void upstream.body?.cancel();
    throw upstreamError(upstream.status);
  }

  if (!upstream.headers.get('content-type')?.toLowerCase().includes('text/event-stream') || !upstream.body) {
    void upstream.body?.cancel();
    throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned an invalid streaming response.');
  }

  return upstream;
}

export function validateGeminiEventStream(
  stream: ReadableStream<Uint8Array>
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  let buffer = '';
  let sawModel = false;
  let sawChoice = false;
  let sawDone = false;

  const inspectLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const payload = trimmed.slice(5).trim();
    if (payload === '[DONE]') {
      sawDone = true;
      return;
    }

    let event: unknown;
    try {
      event = JSON.parse(payload);
    } catch {
      throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned malformed streaming data.');
    }
    if (!isRecord(event) || !Array.isArray(event.choices)) {
      throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned an invalid streaming event.');
    }
    if (typeof event.model === 'string' && event.model.trim()) sawModel = true;
    if (event.choices.length > 0) sawChoice = true;
  };

  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        let newline = buffer.indexOf('\n');
        while (newline >= 0) {
          inspectLine(buffer.slice(0, newline));
          buffer = buffer.slice(newline + 1);
          newline = buffer.indexOf('\n');
        }
        controller.enqueue(chunk);
      },
      flush() {
        buffer += decoder.decode();
        if (buffer) inspectLine(buffer);
        if (!sawModel || !sawChoice || !sawDone) {
          throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned an incomplete streaming response.');
        }
      },
    })
  );
}
