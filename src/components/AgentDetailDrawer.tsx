import { ArrowRight, ShieldCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import type { Agent } from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';
import { HelpTip } from './HelpTip';

interface AgentDetailDrawerProps {
  agent: Agent | null;
  onClose: () => void;
  onToggleConnect: (agentId: string) => void;
  onTogglePermission: (agentId: string, permissionId: string) => void;
  onTrySamplePrompt: (prompt: string) => void;
}

export function AgentDetailDrawer({
  agent,
  onClose,
  onToggleConnect,
  onTogglePermission,
  onTrySamplePrompt,
}: AgentDetailDrawerProps) {
  useEffect(() => {
    if (!agent) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [agent, onClose]);

  if (!agent) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${agent.name} details`}
    >
      <div
        className="fixed inset-0 bg-[#172B22]/25 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="ab-dialog-enter relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-[#DCE5D8]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#EBF0E8] px-6 py-5">
          <div className="flex items-start gap-3.5 min-w-0">
            <AgentIcon icon={agent.icon} size="lg" />
            <div className="min-w-0">
              <h2 className="font-display text-[19px] font-semibold text-[#172B22]">
                {agent.name}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                <span>{agent.listingType === 'published' ? 'Published Agent' : 'Demo Agent'}</span>
                <span aria-hidden="true"> · </span>
                <span className={agent.connected ? 'font-medium text-[#244D3A]' : ''}>
                  {agent.connected ? 'Connected' : 'Not Connected'}
                </span>
              </p>
              <p className="mt-0.5 text-[12px] text-[#687D72] truncate">
                {agent.provider} · <span className="font-mono">{agent.origin}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close agent details"
            className="rounded-lg p-1.5 text-[#687D72] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          <section className="space-y-4">
            <p className="text-[14.5px] leading-[1.65] text-[#496054]">
              {agent.fullDescription}
            </p>

            <dl className="divide-y divide-[#EFF3ED] rounded-xl border border-[#E7EDE4] bg-[#FAFBF9] px-4">
              <div className="py-3.5">
                <dt className="text-[12px] font-medium text-[#687D72]">What it does</dt>
                <dd className="mt-0.5 text-[14px] text-[#172B22]">{agent.whatItDoes}</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-[12px] font-medium text-[#687D72]">Capabilities</dt>
                <dd className="mt-1 space-y-1">
                  {agent.capabilities.map((cap) => (
                    <p key={cap} className="text-[13.5px] text-[#172B22]">
                      · {cap}
                    </p>
                  ))}
                </dd>
              </div>
              <div className="py-3.5">
                <dt className="text-[12px] font-medium text-[#687D72]">Required input</dt>
                <dd className="mt-0.5 text-[14px] text-[#172B22]">{agent.infoNeeded}</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-[12px] font-medium text-[#687D72]">Expected output</dt>
                <dd className="mt-0.5 text-[14px] text-[#172B22]">{agent.resultProvided}</dd>
              </div>
            </dl>
          </section>

          <section className="border-t border-[#EFF3ED] pt-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h3 className="font-display text-[14.5px] font-semibold text-[#172B22]">
                  What this agent is allowed to access
                </h3>
                <HelpTip
                  label="How permissions work"
                  text="Agents only see the details you approve. You can turn permissions off or disconnect an agent anytime."
                />
              </div>
            </div>
            <p className="mt-1 text-[12.5px] text-[#687D72]">
              {agent.connected
                ? 'Toggle any item below to change access immediately.'
                : 'These permissions apply only after you choose Connect.'}
            </p>

            <div className="mt-4 divide-y divide-[#EFF3ED] border-t border-b border-[#EFF3ED]">
              {agent.permissions.map((perm) => (
                <div key={perm.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-[#172B22]">{perm.label}</p>
                    <p className="mt-0.5 text-[12.5px] text-[#687D72]">{perm.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={perm.enabled}
                    aria-label={perm.label}
                    onClick={() => onTogglePermission(agent.id, perm.id)}
                    disabled={!agent.connected}
                    className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      !agent.connected ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                    } ${perm.enabled ? 'bg-[#244D3A]' : 'bg-[#CBD6C7]'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        perm.enabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="border-t border-[#EFF3ED] pt-6">
            <h3 className="font-display text-[14.5px] font-semibold text-[#172B22]">
              Try a demo example
            </h3>
            <p className="mt-1 text-[12.5px] text-[#687D72]">
              Creates a sample task so you can preview how approval and collaboration work.
            </p>
            <button
              type="button"
              onClick={() => {
                onTrySamplePrompt(agent.samplePrompt);
                onClose();
              }}
              className="mt-3 flex w-full items-center justify-between gap-3 rounded-lg border border-[#E0E7DD] bg-[#F8FAF6] px-4 py-3 text-left text-[13.5px] text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#EFF4EC]"
            >
              <span>{agent.samplePrompt}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#244D3A]" />
            </button>
          </section>

          <div className="flex items-start gap-2.5 text-[12.5px] text-[#687D72]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]" strokeWidth={1.65} />
            <span>
              In this demo preview, no personal accounts are linked and no bookings or messages are sent externally.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#EBF0E8] bg-[#FAFBF9] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22] whitespace-nowrap"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onToggleConnect(agent.id)}
            disabled={!agent.connected}
            className={`h-10 rounded-lg px-5 text-[13.5px] font-medium transition-colors whitespace-nowrap ${
              agent.connected
                ? 'border border-[#CBD6C7] bg-white text-[#172B22] hover:bg-[#F4F7F1]'
                : 'cursor-not-allowed border border-[#DCE5D8] bg-[#F4F7F1] text-[#687D72]'
            }`}
          >
            {agent.connected
              ? 'Disconnect agent'
              : agent.listingType === 'demo'
                ? 'Demo only'
                : 'Transport unavailable'}
          </button>
        </div>
      </div>
    </div>
  );
}
