import { Check } from 'lucide-react';
import type { Agent } from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';

interface AgentCardProps {
  agent: Agent;
  onViewDetails: (agent: Agent) => void;
  onToggleConnect?: (agentId: string) => void;
  showConnectAction?: boolean;
}

export function AgentCard({
  agent,
  onViewDetails,
  onToggleConnect,
  showConnectAction = false,
}: AgentCardProps) {
  const listingLabel =
    agent.listingType === 'published' ? 'Published Agent' : 'Demo Agent';
  const connectionLabel = agent.connected ? 'Connected' : 'Not Connected';

  return (
    <article className="calm-card calm-card-interactive flex h-full flex-col rounded-xl p-6">
      <div className="flex items-start gap-3.5">
        <AgentIcon icon={agent.icon} />
        <div className="min-w-0 flex-1 pt-0.5">
          <h3 className="font-display text-[16px] font-semibold leading-snug text-[#172B22]">
            {agent.name}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[#687D72]">
            <span
              className={
                agent.listingType === 'published' ? 'font-medium text-[#244D3A]' : ''
              }
            >
              {listingLabel}
            </span>
            <span aria-hidden="true"> · </span>
            <span className={agent.connected ? 'font-medium text-[#244D3A]' : ''}>
              {connectionLabel}
            </span>
          </p>
        </div>
      </div>

      <p className="mt-4 text-[14px] leading-[1.55] text-[#2F453B]">
        {agent.whatItDoes}
      </p>

      <dl className="mt-4 flex-1 space-y-2.5 border-t border-[#EFF3ED] pt-4 text-[13px] leading-[1.5]">
        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Needs</dt>
          <dd className="mt-0.5 text-[#496054]">{agent.infoNeeded}</dd>
        </div>
        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Provides</dt>
          <dd className="mt-0.5 text-[#496054]">{agent.resultProvided}</dd>
        </div>
      </dl>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#EFF3ED] pt-4">
        <button
          type="button"
          onClick={() => onViewDetails(agent)}
          className={`inline-flex h-9 items-center justify-center rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
            showConnectAction
              ? 'px-2 -ml-2 text-[#52695D] hover:bg-[#F4F7F1] hover:text-[#172B22]'
              : 'w-full border border-[#DCE5D8] bg-white px-4 text-[#172B22] hover:border-[#A9BDA6] hover:bg-[#F6F9F4]'
          }`}
        >
          View details
        </button>

        {showConnectAction && onToggleConnect && (
          <button
            type="button"
            onClick={() => onToggleConnect(agent.id)}
            disabled={!agent.connected}
            title={
              agent.connected
                ? 'Disconnect verified agent'
                : agent.listingType === 'demo'
                  ? 'Demo profiles cannot establish network connections'
                  : 'A live connection transport is not configured'
            }
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              agent.connected
                ? 'bg-[#E9F0E6] text-[#1F4232] hover:bg-[#DCE7D7]'
                : 'cursor-not-allowed border border-[#DCE5D8] bg-[#F4F7F1] text-[#687D72]'
            }`}
          >
            {agent.connected && <Check className="h-3.5 w-3.5" strokeWidth={2.25} />}
            <span>
              {agent.connected
                ? 'Connected'
                : agent.listingType === 'demo'
                  ? 'Demo only'
                  : 'Not connected'}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
