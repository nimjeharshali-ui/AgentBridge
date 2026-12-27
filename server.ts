import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  GeminiProxyError,
  requestGeminiChatCompletion,
  validateGeminiEventStream,
} from './src/services/geminiOpenAiProxy';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type SupportedProviderId = 'gemini' | 'openai' | 'anthropic';
type SupportedGeminiModel = 'gemini-helium' | 'gemini-3.5-flash-lite';

const ALLOWED_GEMINI_MODELS: SupportedGeminiModel[] = [
  'gemini-helium',
  'gemini-3.5-flash-lite',
];

interface ServerAiConfig {
  provider: SupportedProviderId;
  model: SupportedGeminiModel;
  updatedAt: string | null;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestLatencyMs: number | null;
  lastTestMessage: string | null;
}

const serverAiConfig: ServerAiConfig = {
  provider: 'gemini',
  model: 'gemini-helium',
  updatedAt: null,
  lastTestedAt: null,
  lastTestOk: null,
  lastTestLatencyMs: null,
  lastTestMessage: null,
};

// Per-user config state prevents one authenticated user from seeing or mutating another user's settings or test results.
const userAiConfigs = new Map<string, ServerAiConfig>();

function getOrCreateUserAiConfig(userId: string): ServerAiConfig {
  const existing = userAiConfigs.get(userId);
  if (existing) return existing;
  const fresh: ServerAiConfig = {
    provider: 'gemini',
    model: serverAiConfig.model,
    updatedAt: null,
    lastTestedAt: null,
    lastTestOk: null,
    lastTestLatencyMs: null,
    lastTestMessage: null,
  };
  userAiConfigs.set(userId, fresh);
  if (userAiConfigs.size > 1000) {
    const oldestKey = userAiConfigs.keys().next().value;
    if (oldestKey) userAiConfigs.delete(oldestKey);
  }
  return fresh;
}

function getEffectiveModel(userId?: string | null): SupportedGeminiModel {
  if (userId) {
    return userAiConfigs.get(userId)?.model ?? serverAiConfig.model;
  }
  return serverAiConfig.model;
}

function getBearerToken(req: Request): string | null {
  const authorization = req.header('authorization') ?? '';
  return authorization.match(/^Bearer\s+([^\s]+)$/i)?.[1] ?? null;
}

function getClientAddress(req: Request): string {
  if (process.env.TRUST_PROXY === 'true') {
    const forwarded = req.header('x-forwarded-for');
    if (forwarded) {
      const first = forwarded.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return req.socket.remoteAddress ?? 'unknown';
}

function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

async function verifySupabaseUser(accessToken: string): Promise<string | null> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!supabaseUrl || !publishableKey) return null;

  const response = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) return null;
  const user = (await response.json()) as { id?: unknown };
  return typeof user.id === 'string' ? user.id : null;
}

async function persistTaskExecutionResult(params: {
  accessToken: string;
  userId: string;
  taskId: string;
  answer: string;
  model: string;
  executedAt: string;
  executionDurationMs: number;
}): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!supabaseUrl || !publishableKey) return false;

  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const query = `user_id=eq.${encodeURIComponent(params.userId)}&id=eq.${encodeURIComponent(params.taskId)}`;
  const headers = {
    apikey: publishableKey,
    Authorization: `Bearer ${params.accessToken}`,
    'Content-Type': 'application/json',
  };

  try {
    const getRes = await fetch(`${baseUrl}/rest/v1/tasks?select=task_data&${query}`, {
      method: 'GET',
      headers,
    });
    if (!getRes.ok) return false;
    const rows = (await getRes.json()) as Array<{ task_data?: Record<string, unknown> }>;
    const existing = rows[0]?.task_data;
    if (!existing || typeof existing !== 'object') return false;

    const existingSteps = Array.isArray(existing.steps)
      ? (existing.steps as Array<Record<string, unknown>>)
      : [];
    let updatedFirstApproved = false;
    const updatedSteps = existingSteps.map((step) => {
      if (!updatedFirstApproved && step?.approved === true) {
        updatedFirstApproved = true;
        return { ...step, status: 'done', outputText: params.answer };
      }
      return step;
    });

    const updatedTaskData = {
      ...existing,
      status: 'completed',
      failureReason: undefined,
      consentRecordedAt:
        typeof existing.consentRecordedAt === 'string' && existing.consentRecordedAt
          ? existing.consentRecordedAt
          : params.executedAt,
      combinedResultTitle: 'Gemini model response (no external agents contacted)',
      combinedResultSections: [
        {
          heading: 'AgentBridge task runtime',
          body: params.answer,
        },
      ],
      steps: updatedSteps,
      modelUsed: params.model,
      executedAt: params.executedAt,
      executionDurationMs: params.executionDurationMs,
      liveSourcesQueried: false,
      externalAgentsContacted: false,
    };

    const patchRes = await fetch(`${baseUrl}/rest/v1/tasks?${query}`, {
      method: 'PATCH',
      headers: {
        ...headers,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ task_data: updatedTaskData }),
    });
    if (!patchRes.ok) return false;

    const stepRows = updatedSteps
      .filter((step) => typeof step?.id === 'string' && step.id.trim().length > 0)
      .map((step) => ({
        user_id: params.userId,
        id: step.id as string,
        task_id: params.taskId,
        step_data: step,
      }));
    if (stepRows.length > 0) {
      await fetch(`${baseUrl}/rest/v1/task_steps?on_conflict=user_id,id`, {
        method: 'POST',
        headers: {
          ...headers,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(stepRows),
      });
    }

    const taskTitle =
      typeof existing.title === 'string' && existing.title.trim()
        ? existing.title.trim()
        : params.taskId;
    const eventId = `exec-${params.taskId}-${params.executedAt.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const eventPayload = {
      user_id: params.userId,
      id: eventId,
      event_data: {
        id: eventId,
        type: 'Task completed',
        title: 'Task response persisted',
        description: `Saved Gemini (${params.model}) response for "${taskTitle}".`,
        agents: ['AgentBridge task runtime'],
        timestamp: new Date(params.executedAt).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        }),
        dateGroup: 'Today',
        isoDate: params.executedAt,
        status: 'Completed',
        details: `Execution finished in ${params.executionDurationMs} ms with user consent. No external agents or live sources were contacted.`,
        isDemo: false,
      },
    };
    await fetch(`${baseUrl}/rest/v1/activity_events?on_conflict=user_id,id`, {
      method: 'POST',
      headers: {
        ...headers,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([eventPayload]),
    });

    return true;
  } catch {
    return false;
  }
}

function buildPublicConfigResponse(userId: string) {
  const configured = isGeminiConfigured();
  const state = userAiConfigs.get(userId) ?? serverAiConfig;
  return {
    provider: state.provider,
    model: state.model,
    geminiConfigured: configured,
    keySource: configured ? 'environment' : 'not_configured',
    persistenceScope: 'server_user_session',
    updatedAt: state.updatedAt,
    lastTestedAt: state.lastTestedAt,
    lastTestOk: state.lastTestOk,
    lastTestLatencyMs: state.lastTestLatencyMs,
    lastTestMessage: state.lastTestMessage,
    supportedProviders: [
      {
        id: 'gemini',
        name: 'Google Gemini',
        available: true,
        note: configured
          ? 'Server environment secret detected (GEMINI_API_KEY).'
          : 'Supported server-side. Configure GEMINI_API_KEY in Settings > Secrets.',
      },
      {
        id: 'openai',
        name: 'OpenAI',
        available: false,
        note: 'Not configured on this server yet.',
      },
      {
        id: 'anthropic',
        name: 'Anthropic Claude',
        available: false,
        note: 'Not configured on this server yet.',
      },
    ],
    supportedModels: [
      {
        id: 'gemini-helium',
        label: 'Gemini Helium',
        description: 'Balanced speed and quality for everyday task planning.',
      },
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash Lite',
        description: 'Lightweight and fast for quick checks and summaries.',
      },
    ],
  };
}

function getFriendlyGeminiError(error: unknown): { status: number; code: string; message: string } {
  if (error instanceof GeminiProxyError) {
    return { status: error.status, code: error.code, message: error.message };
  }
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const lower = rawMessage.toLowerCase();

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return {
      status: 504,
      code: 'REQUEST_TIMEOUT',
      message: 'The Gemini request timed out. Please try again.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('invalid api key')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The server Gemini API key appears invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403') || lower.includes('forbidden')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Access was denied for this Gemini API key. Check your key permissions in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'The Gemini API quota or rate limit was reached. Wait briefly or check your plan in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The selected Gemini model is not available for this server key. Try Gemini Helium instead.',
    };
  }
  return {
    status: 502,
    code: 'CONNECTION_FAILED',
    message: 'Could not reach the Gemini API from the server. Check your connection and server configuration.',
  };
}

function isPortInUse(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', (err: NodeJS.ErrnoException) => {
      resolve(err.code === 'EADDRINUSE');
    });
    tester.once('listening', () => {
      tester.close(() => resolve(false));
    });
    tester.listen(port, host);
  });
}

async function isAgentBridgeRunning(port: number): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const data = (await res.json()) as Record<string, unknown>;
    return data.ok === true && data.service === 'agentbridge';
  } catch {
    return false;
  }
}

async function createServer() {
  const port = Number(process.env.PORT) || 3000;
  const host = '0.0.0.0';
  const localUrl = `http://localhost:${port}`;

  // Check whether the preferred port is already in use BEFORE starting Vite
  // so Vite never prints a confusing WebSocket port conflict or switches ports.
  if (await isPortInUse(port, host)) {
    const alreadyAgentBridge = await isAgentBridgeRunning(port);
    if (alreadyAgentBridge) {
      console.error(`\nPort ${port} is already in use by a running AgentBridge server.`);
      console.error(`  ➜  Open: ${localUrl}`);
      console.error('  ➜  To restart it, press Ctrl+C in the other terminal and run npm run dev again.\n');
    } else {
      console.error(`\nPort ${port} is already in use by another process.`);
      console.error('  ➜  Please stop that process before running npm run dev.\n');
    }
    process.exit(1);
  }

  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }
  app.use(express.json({ limit: '128kb' }));
  const taskRequestsByUser = new Map<string, number[]>();
  const oawRequestsByAddress = new Map<string, number[]>();
  const aiTestRequestsByAddress = new Map<string, number[]>();
  const aiConfigRequestsByAddress = new Map<string, number[]>();

  const isRateLimited = (
    bucket: Map<string, number[]>,
    key: string,
    limit: number,
    windowMs = 60_000
  ): boolean => {
    const now = Date.now();
    const recent = (bucket.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= limit) {
      bucket.set(key, recent);
      return true;
    }
    recent.push(now);
    bucket.set(key, recent);
    if (bucket.size > 1000) {
      for (const [storedKey, timestamps] of bucket) {
        const active = timestamps.filter((ts) => now - ts < windowMs);
        if (active.length === 0) bucket.delete(storedKey);
        else bucket.set(storedKey, active);
      }
    }
    return false;
  };

  // Baseline security headers without blocking framing for /bridge/action-bridge.html.
  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (!req.path.startsWith('/bridge/')) {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }
    next();
  });

  // Serve CORS headers on public Open Agentic Web discovery artifacts so
  // peer browsers can read them without exposing credentials.
  app.use((req: Request, res: Response, next) => {
    const p = req.path;
    if (
      p === '/agent-manifest.json' ||
      p.endsWith('/agent-manifest.json') ||
      p === '/links.json' ||
      p.endsWith('/links.json') ||
      p === '/agent-mcp.json' ||
      p.endsWith('/agent-mcp.json') ||
      p.endsWith('.network.json') ||
      p.startsWith('/.well-known/')
    ) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  // Public non-secret health check for startup port detection and host probes.
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'agentbridge' });
  });

  // Return authenticated user's non-secret AI model configuration status only.
  app.get('/api/ai/config', async (req: Request, res: Response) => {
    const bearer = getBearerToken(req);
    if (!bearer) {
      res.status(401).json({
        error: 'Sign in with your Supabase account to view AI model settings.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }

    let userId: string | null;
    try {
      userId = await verifySupabaseUser(bearer);
    } catch {
      res.status(503).json({
        error: 'Supabase session verification is temporarily unavailable.',
        code: 'AUTH_UNAVAILABLE',
      });
      return;
    }
    if (!userId) {
      res.status(401).json({
        error: 'Your Supabase session is invalid or expired. Sign in again.',
        code: 'INVALID_SESSION',
      });
      return;
    }
    res.json(buildPublicConfigResponse(userId));
  });

  app.post('/api/oaw/v1/chat/completions', async (req: Request, res: Response) => {
    const origin = req.header('origin');
    if (origin) {
      let originHost: string;
      try {
        originHost = new URL(origin).host.toLowerCase();
      } catch {
        res.status(403).json({ error: 'The model request origin is not allowed.', code: 'ORIGIN_NOT_ALLOWED' });
        return;
      }
      if (originHost !== req.header('host')?.toLowerCase()) {
        res.status(403).json({ error: 'The model request origin is not allowed.', code: 'ORIGIN_NOT_ALLOWED' });
        return;
      }
    }

    const address = getClientAddress(req);
    if (isRateLimited(oawRequestsByAddress, address, 20)) {
      res.status(429).json({ error: 'Model request limit reached. Wait a minute and try again.', code: 'RATE_LIMITED' });
      return;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 90_000);
    const abortWhenClientDisconnects = () => {
      if (!res.writableEnded) controller.abort();
    };
    req.once('aborted', abortWhenClientDisconnects);
    res.once('close', abortWhenClientDisconnects);

    try {
      const upstream = await requestGeminiChatCompletion(req.body, {
        apiKey: process.env.GEMINI_API_KEY ?? '',
        model: serverAiConfig.model,
        signal: controller.signal,
      });
      const upstreamBody = upstream.body;
      if (!upstreamBody) {
        throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned an empty streaming response.');
      }

      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');

      await validateGeminiEventStream(upstreamBody).pipeTo(
        new WritableStream<Uint8Array>({
          async write(chunk) {
            if (!res.write(Buffer.from(chunk))) {
              await new Promise<void>((resolve, reject) => {
                const onDrain = () => {
                  cleanup();
                  resolve();
                };
                const onClose = () => {
                  cleanup();
                  reject(new Error('The model client disconnected.'));
                };
                const onError = (error: Error) => {
                  cleanup();
                  reject(error);
                };
                const cleanup = () => {
                  res.off('drain', onDrain);
                  res.off('close', onClose);
                  res.off('error', onError);
                };
                res.once('drain', onDrain);
                res.once('close', onClose);
                res.once('error', onError);
              });
            }
          },
          close() {
            res.end();
          },
          abort(reason) {
            if (!res.destroyed) {
              res.destroy();
            }
          },
        }),
        { signal: controller.signal }
      );
    } catch (error) {
      if (res.headersSent || res.destroyed) {
        if (!res.destroyed) res.destroy();
        return;
      }
      const failure = error instanceof GeminiProxyError
        ? error
        : timedOut
          ? new GeminiProxyError(504, 'REQUEST_TIMEOUT', 'The Gemini request timed out. Please try again.')
          : new GeminiProxyError(502, 'PROVIDER_UNAVAILABLE', 'Could not complete the Gemini model request.');
      res.status(failure.status).json({ error: failure.message, code: failure.code });
    } finally {
      clearTimeout(timeout);
      req.off('aborted', abortWhenClientDisconnects);
      res.off('close', abortWhenClientDisconnects);
    }
  });

  app.post('/api/tasks/execute', async (req: Request, res: Response) => {
    const authorization = req.header('authorization') ?? '';
    const bearer = authorization.match(/^Bearer\s+([^\s]+)$/i)?.[1];
    if (!bearer) {
      res.status(401).json({ error: 'A valid Supabase session is required to run tasks.' });
      return;
    }

    let userId: string | null;
    try {
      userId = await verifySupabaseUser(bearer);
    } catch {
      res.status(503).json({ error: 'Supabase session verification is temporarily unavailable.' });
      return;
    }
    if (!userId) {
      res.status(401).json({ error: 'Your Supabase session is invalid or expired. Sign in again.' });
      return;
    }

    const now = Date.now();
    const recentRequests = (taskRequestsByUser.get(userId) ?? []).filter(
      (timestamp) => now - timestamp < 60_000
    );
    if (recentRequests.length >= 10) {
      res.status(429).json({ error: 'Task request limit reached. Wait a minute and try again.' });
      return;
    }
    recentRequests.push(now);
    taskRequestsByUser.set(userId, recentRequests);
    if (taskRequestsByUser.size > 1000) {
      for (const [storedUserId, timestamps] of taskRequestsByUser) {
        const recent = timestamps.filter((timestamp) => now - timestamp < 60_000);
        if (recent.length === 0) taskRequestsByUser.delete(storedUserId);
        else taskRequestsByUser.set(storedUserId, recent);
      }
    }

    const body = req.body as {
      taskId?: unknown;
      consent?: unknown;
      prompt?: unknown;
      category?: unknown;
      details?: unknown;
    };
    if (body?.consent !== true) {
      res.status(403).json({ error: 'Explicit consent is required before task details are shared.' });
      return;
    }
    if (
      typeof body?.prompt !== 'string' ||
      body.prompt.trim().length < 6 ||
      body.prompt.length > 8000 ||
      typeof body.category !== 'string' ||
      body.category.length > 80 ||
      (body.details !== undefined &&
        (typeof body.details !== 'object' || body.details === null || Array.isArray(body.details)))
    ) {
      res.status(400).json({ error: 'Provide a task prompt, category, and valid task details.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'Task execution is unavailable: the server has no Gemini API key configured.',
      });
      return;
    }

    const taskInput = JSON.stringify({
      prompt: body.prompt.trim(),
      category: body.category,
      details: body.details ?? {},
    });
    const instructions = [
      'You are AgentBridge task runtime, powered by Google Gemini.',
      'Answer the user task as helpfully as possible using only your general model knowledge and the supplied task details.',
      'You have no web search, external agent, account, repository, booking, shopping, or messaging tools in this request.',
      'Never claim to have contacted, connected to, or received a response from an external agent.',
      'Never invent live prices, availability, current job openings, current policies, citations, sources, or research findings.',
      'For requests that depend on current or externally verified information, state that you cannot verify it here and provide a practical research checklist or ask the user to supply sources.',
      'For software-development requests, you may provide code or a plan, but do not claim to have edited or tested a repository.',
      'Clearly distinguish assumptions from facts supplied by the user.',
      `Task data (JSON): ${taskInput}`,
    ].join('\n');

    const taskModel = getEffectiveModel(userId);
    const taskId =
      typeof body.taskId === 'string' && body.taskId.trim().length > 0 && body.taskId.length <= 160
        ? body.taskId.trim()
        : null;
    const startedAt = Date.now();
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'agentbridge-task-runtime' }, timeout: 90_000 },
      });
      const interaction = await ai.interactions.create({
        model: taskModel,
        input: instructions,
        store: false,
      });
      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The model returned no task response. Please retry.' });
        return;
      }
      const executionDurationMs = Math.max(0, Date.now() - startedAt);
      const executedAt = new Date().toISOString();
      const persisted = taskId
        ? await persistTaskExecutionResult({
            accessToken: bearer,
            userId,
            taskId,
            answer,
            model: taskModel,
            executedAt,
            executionDurationMs,
          })
        : false;
      res.json({
        answer,
        model: taskModel,
        executionDurationMs,
        executedAt,
        liveSourcesQueried: false,
        externalAgentsContacted: false,
        persisted,
      });
    } catch (error) {
      const friendly = getFriendlyGeminiError(error);
      res.status(friendly.status).json({ error: friendly.message, code: friendly.code });
    }
  });

  // Update non-secret provider & model selection for the authenticated user session.
  app.post('/api/ai/config', async (req: Request, res: Response) => {
    const bearer = getBearerToken(req);
    if (!bearer) {
      res.status(401).json({
        error: 'Sign in with your Supabase account to save AI model settings.',
        code: 'AUTH_REQUIRED',
      });
      return;
    }

    let userId: string | null;
    try {
      userId = await verifySupabaseUser(bearer);
    } catch {
      res.status(503).json({
        error: 'Supabase session verification is temporarily unavailable.',
        code: 'AUTH_UNAVAILABLE',
      });
      return;
    }
    if (!userId) {
      res.status(401).json({
        error: 'Your Supabase session is invalid or expired. Sign in again.',
        code: 'INVALID_SESSION',
      });
      return;
    }

    if (isRateLimited(aiConfigRequestsByAddress, userId, 10)) {
      res.status(429).json({
        error: 'Configuration update limit reached. Wait a minute and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }

    // Explicitly refuse raw secrets if ever sent to this endpoint.
    if ('apiKey' in body || 'api_key' in body || 'secret' in body || 'key' in body) {
      res.status(400).json({
        error: 'API keys are not accepted by this endpoint. Manage GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const provider = body.provider;
    const model = body.model;

    if (provider !== 'gemini') {
      res.status(400).json({
        error: 'Only Google Gemini is enabled on this server.',
      });
      return;
    }

    if (typeof model !== 'string' || !ALLOWED_GEMINI_MODELS.includes(model as SupportedGeminiModel)) {
      res.status(400).json({
        error: 'Please choose a supported Gemini model.',
      });
      return;
    }

    const userConfig = getOrCreateUserAiConfig(userId);
    userConfig.provider = 'gemini';
    userConfig.model = model as SupportedGeminiModel;
    userConfig.updatedAt = new Date().toISOString();

    res.json({
      ok: true,
      message: 'Model configuration saved for your account session.',
      config: buildPublicConfigResponse(userId),
    });
  });

  // Test the server-side Gemini API connection without exposing credentials.
  app.post('/api/ai/test', async (req: Request, res: Response) => {
    const bearer = getBearerToken(req);
    if (!bearer) {
      res.status(401).json({
        ok: false,
        code: 'AUTH_REQUIRED',
        message: 'Sign in with your Supabase account to run a live Gemini connection test.',
      });
      return;
    }

    let userId: string | null;
    try {
      userId = await verifySupabaseUser(bearer);
    } catch {
      res.status(503).json({
        ok: false,
        code: 'AUTH_UNAVAILABLE',
        message: 'Supabase session verification is temporarily unavailable.',
      });
      return;
    }
    if (!userId) {
      res.status(401).json({
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Your Supabase session is invalid or expired. Sign in again.',
      });
      return;
    }

    if (isRateLimited(aiTestRequestsByAddress, userId, 5)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Connection test limit reached. Wait a minute and try again.',
        config: buildPublicConfigResponse(userId),
      });
      return;
    }

    const userConfig = getOrCreateUserAiConfig(userId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const requestedModel =
      typeof body.model === 'string' && ALLOWED_GEMINI_MODELS.includes(body.model as SupportedGeminiModel)
        ? (body.model as SupportedGeminiModel)
        : userConfig.model;

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      const testedAt = new Date().toISOString();
      const message =
        'No Gemini API key is set on the server. Configure GEMINI_API_KEY in Settings > Secrets to run a live connection test.';
      userConfig.lastTestedAt = testedAt;
      userConfig.lastTestOk = false;
      userConfig.lastTestLatencyMs = null;
      userConfig.lastTestMessage = message;
      res.status(400).json({
        ok: false,
        code: 'KEY_MISSING',
        message,
        testedAt,
        config: buildPublicConfigResponse(userId),
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'agentbridge-ai-connection-test' }, timeout: 45_000 },
      });

      const interaction = await ai.interactions.create({
        model: requestedModel,
        input: 'Reply with OK.',
        store: false,
      });

      const latencyMs = Date.now() - startedAt;
      const testedAt = new Date().toISOString();
      const replyText = typeof interaction.output_text === 'string' ? interaction.output_text.trim() : '';
      if (!replyText) {
        throw new GeminiProxyError(502, 'INVALID_PROVIDER_RESPONSE', 'Gemini returned an empty connection-test response.');
      }
      const replyPreview = replyText.slice(0, 60);
      const message = `Connected to ${requestedModel} in ${latencyMs} ms.`;

      userConfig.lastTestedAt = testedAt;
      userConfig.lastTestOk = true;
      userConfig.lastTestLatencyMs = latencyMs;
      userConfig.lastTestMessage = message;

      res.json({
        ok: true,
        model: requestedModel,
        latencyMs,
        replyPreview,
        message,
        testedAt,
        config: buildPublicConfigResponse(userId),
      });
    } catch (error) {
      const friendly = getFriendlyGeminiError(error);
      const testedAt = new Date().toISOString();
      userConfig.lastTestedAt = testedAt;
      userConfig.lastTestOk = false;
      userConfig.lastTestLatencyMs = null;
      userConfig.lastTestMessage = friendly.message;

      res.status(friendly.status).json({
        ok: false,
        code: friendly.code,
        message: friendly.message,
        testedAt,
        config: buildPublicConfigResponse(userId),
      });
    }
  });

  // Catch unknown API routes before SPA fallback.
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');
  let viteServer: { close: () => Promise<void> } | null = null;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Share the HTTP server port for HMR WebSocket so Vite doesn't open a separate 24678 port.
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    app.get('*', (_req: Request, res: Response) => {
      res.status(503).send('Application build not found. Run npm run build first.');
    });
  }

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\nPort ${port} is already in use. Stop the running process and try again.\n`);
    } else if (err.code === 'EACCES') {
      console.error(`\nPermission denied while binding to port ${port}.\n`);
    } else {
      console.error(`\nFailed to start AgentBridge server: ${err.message}\n`);
    }
    process.exit(1);
  });

  const shutdown = () => {
    httpServer.close(() => {
      if (viteServer) {
        void viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  httpServer.listen(port, host, () => {
    console.log('');
    console.log('AgentBridge server is running!');
    console.log(`  ➜  Local:   ${localUrl}`);
    console.log('  ➜  Press Ctrl+C to stop');
    console.log('');
  });
}

createServer().catch((err) => {
  console.error('Failed to start AgentBridge server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
