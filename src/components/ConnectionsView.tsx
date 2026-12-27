import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Globe,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import { useState } from 'react';
import type { Agent, AgentConnectionState, NavPage } from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';

interface ConnectionsViewProps {
  agents: Agent[];
  onViewProfile: (agent: Agent) => void;
  onApproveConnection: (agentId: string) => void;
  onDeclinePending: (agentId: string) => void;
  onDisconnect: (agentId: string) => void;
  onReconnect: (agentId: string) => void;
  onNavigate: (page: NavPage) => void;
}

function getRealStatus(agent: Agent): AgentConnectionState {
  if (agent.connectionStatus) return agent.connectionStatus;
  return agent.connected ? 'connected' : 'never';
}

function StatusLabel({
  status,
}: {
  status: AgentConnectionState;
}) {
  if (status === 'connected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#244D3A] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        Connected
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#315E45] whitespace-nowrap">
        <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        Connection request pending
      </span>
    );
  }
  if (status === 'never') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#687D72] whitespace-nowrap">
        <Unlink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        Not connected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#687D72] whitespace-nowrap">
      <Unlink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
      Disconnected
    </span>
  );
}

interface ConnectionCardProps {
  agent: Agent;
  status: AgentConnectionState;
  isConfirmingDisconnect: boolean;
  onRequestDisconnect: () => void;
  onCancelDisconnect: () => void;
  onConfirmDisconnect: () => void;
  onViewProfile: () => void;
  onApprove: () => void;
  onDecline: () => void;
  onReconnect: () => void;
}

function ConnectionCard({
  agent,
  status,
  isConfirmingDisconnect,
  onRequestDisconnect,
  onCancelDisconnect,
  onConfirmDisconnect,
  onViewProfile,
  onApprove,
  onDecline,
  onReconnect,
}: ConnectionCardProps) {
  const enabledPermissions = agent.permissions.filter((p) => p.enabled);
  const isDemo = agent.listingType === 'demo';
  const establishedAt = agent.connectedAt ?? agent.lastCommunication ?? null;

  return (
    <article className="calm-card flex h-full flex-col justify-between gap-5 rounded-xl p-6 transition-colors hover:border-[#C2D0BD]">
      <div className="space-y-4">
        {/* Card Header: identity, connection kind & status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <AgentIcon icon={agent.icon} size="lg" />
            <div className="min-w-0">
              <h3 className="font-display text-[16px] font-semibold text-[#172B22] truncate">
                {agent.name}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#687D72]">
                {agent.category}
                <span aria-hidden="true"> · </span>
                <span className={isDemo ? 'text-[#5C7064]' : 'font-medium text-[#244D3A]'}>
                  {agent.connected
                    ? 'Verified live connection'
                    : isDemo
                      ? 'Demo agent listing'
                      : 'Published agent listing'}
                </span>
              </p>
            </div>
          </div>

          <StatusLabel status={status} />
        </div>

        {/* Origin and connection timestamps */}
        <div className="space-y-1.5 text-[12.5px] text-[#687D72]">
          <p className="flex items-center gap-1.5 min-w-0">
            <Globe className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span className="font-mono text-[12px] truncate">{agent.origin}</span>
            {isDemo && <span className="shrink-0 text-[#687D72]">(sample)</span>}
          </p>

          {status === 'connected' && (
            <p className="tabular-nums text-[#496054]">
              Established: {establishedAt ?? 'Not recorded'}
            </p>
          )}

          {agent.lastCommunication && agent.lastCommunication !== establishedAt && (
            <p className="tabular-nums">
              Last communication: {agent.lastCommunication}
            </p>
          )}
        </div>

        {/* Capabilities list */}
        <div className="border-t border-[#EFF3ED] pt-4 space-y-1.5">
          <p className="text-[12px] font-medium text-[#687D72]">Capabilities</p>
          <ul className="space-y-1">
            {agent.capabilities.map((cap) => (
              <li
                key={cap}
                className="flex items-start gap-2 text-[13px] leading-snug text-[#496054]"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A9BDA6]"
                />
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Permissions list */}
        <div className="border-t border-[#EFF3ED] pt-4 space-y-1.5">
          <p className="text-[12px] font-medium text-[#687D72]">
            {status === 'connected'
              ? 'Granted permissions'
              : status === 'pending'
                ? 'Requested permissions'
                : 'Previous permissions (inactive)'}
          </p>
          {enabledPermissions.length === 0 ? (
            <p className="text-[13px] text-[#496054]">No permissions enabled.</p>
          ) : (
            <ul className="space-y-1">
              {enabledPermissions.slice(0, 3).map((perm) => (
                <li
                  key={perm.id}
                  className="flex items-start gap-2 text-[13px] leading-snug text-[#2F453B]"
                >
                  <Check
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      status === 'connected' ? 'text-[#244D3A]' : 'text-[#8BA388]'
                    }`}
                    strokeWidth={2}
                  />
                  <span>{perm.label}</span>
                </li>
              ))}
              {enabledPermissions.length > 3 && (
                <li className="pl-5 text-[12px] text-[#687D72]">
                  +{enabledPermissions.length - 3} more
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFF3ED] pt-4">
        {isConfirmingDisconnect ? (
          <div
            className="flex w-full flex-wrap items-center justify-between gap-2"
            role="group"
            aria-label={`Confirm disconnecting ${agent.name}`}
          >
            <span className="text-[13px] text-[#496054]">Disconnect this agent?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onConfirmDisconnect}
                className="h-9 rounded-lg bg-[#7A3B3B] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#642E2E] whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={onCancelDisconnect}
                className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#496054] transition-colors hover:bg-[#F4F7F1] whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onViewProfile}
              aria-label={`Manage ${agent.name}`}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#F4F7F1] whitespace-nowrap"
            >
              Manage
            </button>

            <div className="flex items-center gap-2">
              {status === 'connected' && (
                <button
                  type="button"
                  onClick={onRequestDisconnect}
                  className="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-[13px] font-medium text-[#687D72] transition-colors hover:bg-[#F4F1F1] hover:text-[#6B3A3A] whitespace-nowrap"
                >
                  Disconnect
                </button>
              )}

              {status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={onDecline}
                    className="inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-[13px] font-medium text-[#687D72] transition-colors hover:bg-[#F4F1F1] hover:text-[#6B3A3A] whitespace-nowrap"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={onApprove}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
                  >
                    Approve
                  </button>
                </>
              )}

              {status === 'disconnected' && (
                <button
                  type="button"
                  onClick={onReconnect}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
                >
                  Reconnect
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}

export function ConnectionsView({
  agents,
  onViewProfile,
  onApproveConnection,
  onDeclinePending,
  onDisconnect,
  onReconnect,
  onNavigate,
}: ConnectionsViewProps) {
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<string | null>(null);

  const connectedAgents = agents.filter((a) => getRealStatus(a) === 'connected');
  const pendingAgents = agents.filter((a) => getRealStatus(a) === 'pending');
  const disconnectedAgents = agents.filter((a) => getRealStatus(a) === 'disconnected');

  const hasAnyRecords =
    connectedAgents.length > 0 ||
    pendingAgents.length > 0 ||
    disconnectedAgents.length > 0;

  return (
    <div className="mx-auto max-w-[1040px] space-y-12 pb-16">
      {/* Header */}
      <section className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[580px]">
          <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
            My Connections
          </h1>
          <p className="mt-2 text-[15px] leading-[1.6] text-[#496054]">
            Manage connected agents, pending requests, and disconnected access.
          </p>
        </div>

        {hasAnyRecords && (
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#FAFBF9] whitespace-nowrap shrink-0"
          >
            Discover Agents
          </button>
        )}
      </section>

      {!hasAnyRecords ? (
        <section className="calm-card rounded-xl px-6 py-20 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.65} />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-[20px] font-semibold text-[#172B22]">
              You haven&apos;t connected any agents yet.
            </h2>
            <p className="mx-auto max-w-md text-[14.5px] leading-relaxed text-[#496054]">
              Explore agents to review what they need, or start a task on Home to receive connection requests for your approval.
            </p>
          </div>
          <div className="pt-3">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
            >
              <span>Discover Agents</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-12">
          {/* Connected agents */}
          <section className="space-y-4" aria-labelledby="connected-agents-heading">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="connected-agents-heading"
                className="font-display text-[19px] font-semibold text-[#172B22]"
              >
                Connected agents
              </h2>
              <span className="text-[13px] text-[#687D72] tabular-nums">
                {connectedAgents.length}
              </span>
            </div>
            {connectedAgents.length === 0 ? (
              <div className="rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] px-6 py-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[14px] text-[#496054]">
                  You haven&apos;t approved any connections yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#315E45] whitespace-nowrap self-start"
                >
                  Discover Agents
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {connectedAgents.map((agent) => (
                  <ConnectionCard
                    key={agent.id}
                    agent={agent}
                    status="connected"
                    isConfirmingDisconnect={confirmDisconnectId === agent.id}
                    onRequestDisconnect={() => setConfirmDisconnectId(agent.id)}
                    onCancelDisconnect={() => setConfirmDisconnectId(null)}
                    onConfirmDisconnect={() => {
                      onDisconnect(agent.id);
                      setConfirmDisconnectId(null);
                    }}
                    onViewProfile={() => onViewProfile(agent)}
                    onApprove={() => {}}
                    onDecline={() => {}}
                    onReconnect={() => {}}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Pending connection requests */}
          <section className="space-y-4" aria-labelledby="pending-connections-heading">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="pending-connections-heading"
                className="font-display text-[19px] font-semibold text-[#172B22]"
              >
                Pending requests
              </h2>
              <span className="text-[13px] text-[#687D72] tabular-nums">
                {pendingAgents.length}
              </span>
            </div>
            {pendingAgents.length === 0 ? (
              <div className="rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] px-6 py-6 text-[14px] text-[#687D72]">
                No pending connection requests right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {pendingAgents.map((agent) => (
                  <ConnectionCard
                    key={agent.id}
                    agent={agent}
                    status="pending"
                    isConfirmingDisconnect={false}
                    onRequestDisconnect={() => {}}
                    onCancelDisconnect={() => {}}
                    onConfirmDisconnect={() => {}}
                    onViewProfile={() => onViewProfile(agent)}
                    onApprove={() => onApproveConnection(agent.id)}
                    onDecline={() => onDeclinePending(agent.id)}
                    onReconnect={() => {}}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Disconnected agents */}
          <section className="space-y-4" aria-labelledby="disconnected-agents-heading">
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="disconnected-agents-heading"
                className="font-display text-[19px] font-semibold text-[#172B22]"
              >
                Disconnected agents
              </h2>
              <span className="text-[13px] text-[#687D72] tabular-nums">
                {disconnectedAgents.length}
              </span>
            </div>
            {disconnectedAgents.length === 0 ? (
              <div className="rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] px-6 py-6 text-[14px] text-[#687D72]">
                No disconnected agents.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {disconnectedAgents.map((agent) => (
                  <ConnectionCard
                    key={agent.id}
                    agent={agent}
                    status="disconnected"
                    isConfirmingDisconnect={false}
                    onRequestDisconnect={() => {}}
                    onCancelDisconnect={() => {}}
                    onConfirmDisconnect={() => {}}
                    onViewProfile={() => onViewProfile(agent)}
                    onApprove={() => {}}
                    onDecline={() => {}}
                    onReconnect={() => onReconnect(agent.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
