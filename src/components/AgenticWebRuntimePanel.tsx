import { Globe, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Agent, AgentPermissionRequest, UserTask } from '../types/agentBridge';

interface WorkspaceSnapshot {
  currentPage: string;
  demoAgentsCount: number;
  publishedAgents: Array<{
    name: string;
    origin: string;
    networkUrl?: string;
    frontMan?: string;
  }>;
  connectedAgentsCount: number;
  taskCount: number;
  pendingPermissionRequestsCount: number;
}

declare global {
  interface Window {
    __AGENTBRIDGE_WORKSPACE_STATE__?: WorkspaceSnapshot;
  }
}

interface AgenticWebRuntimePanelProps {
  agents: Agent[];
  tasks: UserTask[];
  permissionRequests: AgentPermissionRequest[];
}

export function AgenticWebRuntimePanel({
  agents,
  tasks,
  permissionRequests,
}: AgenticWebRuntimePanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [bootState, setBootState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState(
    'Open the live runtime to run AgentBridge\'s validated Open Agentic Web network using the server-configured Gemini route, or optionally bring your own API key.'
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bootedRef = useRef(false);

  // Keep read-only workspace snapshot updated for public/site-actions.js (non-secret fields only).
  useEffect(() => {
    const published = agents.filter((a) => a.listingType === 'published');
    const demo = agents.filter((a) => a.listingType === 'demo');
    window.__AGENTBRIDGE_WORKSPACE_STATE__ = {
      currentPage: 'tasks',
      demoAgentsCount: demo.length,
      publishedAgents: published.map((a) => ({
        name: a.name,
        origin: a.origin,
        networkUrl: a.agenticWeb?.networkUrl,
        frontMan: a.agenticWeb?.frontMan,
      })),
      connectedAgentsCount: agents.filter((a) => a.connected).length,
      taskCount: tasks.length,
      pendingPermissionRequestsCount: permissionRequests.filter(
        (r) => r.status === 'pending'
      ).length,
    };
  }, [agents, tasks, permissionRequests]);

  useEffect(() => {
    if (!expanded || bootedRef.current || !containerRef.current) return;
    bootedRef.current = true;
    setBootState('loading');
    setStatusMessage('Loading official Open Agentic Web browser runtime...');

    const originUrl = `${window.location.origin}/`;
    const runtimeUrl = `${originUrl}runtime/index.js`;
    const sandboxWorkerUrl = `${originUrl}runtime/sandbox-worker.js`;
    const targetEl = containerRef.current;

    void (async () => {
      try {
        const mod = (await import(/* @vite-ignore */ runtimeUrl)) as {
          boot: (
            el: string | HTMLElement,
            opts: { originUrl: string; sandboxWorkerUrl: string }
          ) => Promise<{
            engine: {
              mockLLM?: boolean;
              publisherFundedLLM?: boolean;
              byokKey?: string;
            };
          }>;
        };

        const booted = await mod.boot(targetEl, {
          originUrl,
          sandboxWorkerUrl,
        });

        const needsKey =
          !booted.engine.mockLLM &&
          !booted.engine.publisherFundedLLM &&
          (!booted.engine.byokKey || booted.engine.byokKey === 'demo');

        setBootState('ready');
        setStatusMessage(
          booted.engine.mockLLM
            ? 'Runtime loaded in mock mode. Responses are simulated and no live agent call is made.'
            : needsKey
              ? 'Runtime loaded. Expand "AI model settings" inside the chat below to add your own Otari, OpenRouter, or Google AI Studio key.'
              : 'Network configuration loaded. Live calls depend on provider setup, peer policy, and a reachable agent.'
        );
      } catch (err) {
        bootedRef.current = false;
        setBootState('error');
        setStatusMessage(
          err instanceof Error
            ? `Could not boot runtime: ${err.message}`
            : 'Could not boot the Open Agentic Web runtime. Your regular workspace still works normally.'
        );
      }
    })();
  }, [expanded]);

  return (
    <section
      aria-labelledby="oaw-runtime-heading"
      className="calm-card rounded-xl overflow-hidden"
    >
      <div className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#244D3A]" strokeWidth={1.85} />
            <h2
              id="oaw-runtime-heading"
              className="font-display text-[16px] font-semibold text-[#172B22]"
            >
              Open Agentic Web Runtime (Publisher-Funded / Optional BYOK)
            </h2>
          </div>
          <p className="text-[13px] leading-[1.55] text-[#496054]">
            {statusMessage}
          </p>
        </div>

        <button
          type="button"
          aria-label={expanded ? 'Close AgentBridge assistant' : 'Open AgentBridge assistant'}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
        >
          {bootState === 'loading' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{expanded ? 'Hide runtime' : 'Launch live runtime'}</span>
        </button>
      </div>

      <div
        className={
          expanded
            ? 'border-t border-[#EBF0E8] bg-[#FAFBF9] px-6 py-5 space-y-4'
            : 'hidden'
        }
      >
        <div className="flex items-start gap-2.5 text-[12.5px] text-[#496054]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={1.75} />
          <p>
            Runs <span className="font-mono text-[12px]">/agent-manifest.json</span> and{' '}
            <span className="font-mono text-[12px]">/agentbridge.network.json</span> locally in your browser via Cognizant&apos;s official runtime. Partner calls (such as{' '}
            <span className="font-mono text-[12px]">127.0.0.1:8080/tidewhistle_guesthouse</span>) always ask for your consent first, and your API key is sent only to the model provider you choose.
          </p>
        </div>

        <div
          ref={containerRef}
          id="agentbridge-oaw-app"
          className="min-h-[320px] rounded-xl border border-[#DCE5D8] bg-white p-2 overflow-hidden"
        />
      </div>
    </section>
  );
}
