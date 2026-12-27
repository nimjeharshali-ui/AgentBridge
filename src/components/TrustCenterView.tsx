import {
  ArrowRight,
  Check,
  CheckCircle2,
  Globe,
  Info,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type {
  Agent,
  AgentPermissionRequest,
  NavPage,
} from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';

interface TrustCenterViewProps {
  agents: Agent[];
  permissionRequests: AgentPermissionRequest[];
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onRevokePermission: (requestId: string) => void;
  onPreviewDemoRequest: () => void;
  onNavigate: (page: NavPage) => void;
}

export function TrustCenterView({
  agents,
  permissionRequests,
  onApproveRequest,
  onRejectRequest,
  onRevokePermission,
  onPreviewDemoRequest,
  onNavigate,
}: TrustCenterViewProps) {
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const pendingRequests = permissionRequests.filter((r) => r.status === 'pending');
  const historyRequests = permissionRequests.filter((r) => r.status !== 'pending');

  return (
    <div className="mx-auto max-w-[1040px] space-y-10 pb-16">
      {/* Header */}
      <section className="pt-2 max-w-[620px] space-y-2.5">
        <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
          Trust Center
        </h1>
        <p className="text-[15px] leading-[1.6] text-[#496054]">
          Review incoming requests before agents share information. Nothing is approved automatically.
        </p>
      </section>

      {/* Honest verification disclosure */}
      <section className="rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] px-5 py-3.5 flex items-start gap-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#315E45]" strokeWidth={1.75} />
        <p className="text-[13px] leading-relaxed text-[#496054]">
          <strong className="font-medium text-[#172B22]">Demo preview:</strong>{' '}
          Publisher names and <span className="font-mono text-[12px]">.example</span> origins are sample labels until live verification is connected.
        </p>
      </section>

      {/* Pending Permission Approval Screen */}
      <section className="space-y-5" aria-labelledby="pending-approvals-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="pending-approvals-heading"
              className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#172B22]"
            >
              Incoming permission requests
            </h2>
            <p className="mt-1 text-[14px] text-[#687D72]">
              Check which agents are involved, what is shared, and why it is needed.
            </p>
          </div>
          {pendingRequests.length > 0 && (
            <span className="text-[13px] font-medium text-[#244D3A] tabular-nums">
              {pendingRequests.length} waiting
            </span>
          )}
        </div>

        {pendingRequests.length === 0 ? (
          <div className="calm-card rounded-xl px-6 py-14 text-center space-y-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
              <ShieldCheck className="h-5 w-5" strokeWidth={1.65} />
            </div>
            <div className="space-y-1.5">
              <p className="font-display text-[17px] font-semibold text-[#172B22]">
                No permission requests waiting
              </p>
              <p className="mx-auto max-w-md text-[14px] leading-relaxed text-[#496054]">
                When an agent asks to connect or contact another agent, it will appear here for your explicit approval.
              </p>
            </div>
            <div className="pt-2 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
              >
                Start a new task
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onPreviewDemoRequest}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white px-5 text-[13.5px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#F4F7F1] whitespace-nowrap"
              >
                Preview sample request
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {pendingRequests.map((req) => {
              const fromAgent = agents.find((a) => a.id === req.requestingAgentId);
              const toAgent = agents.find((a) => a.id === req.destinationAgentId);

              return (
                <article
                  key={req.id}
                  className="calm-card overflow-hidden rounded-xl border-[#CBD8C7]"
                  aria-label={`Permission request from ${req.requestingAgentName} to ${req.destinationAgentName}`}
                >
                  {/* Visual handshake header */}
                  <div className="border-b border-[#EBF0E8] bg-[#FAFBF9] px-6 py-5">
                    <p className="text-[12.5px] font-medium text-[#244D3A]">
                      Approval needed
                      {req.isDemo ? ' · Demo request' : ''} · {req.createdAt}
                    </p>

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                      <div className="flex items-center gap-3 min-w-0">
                        {fromAgent ? (
                          <AgentIcon icon={fromAgent.icon} size="md" />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#244D3A]">
                            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11.5px] text-[#687D72]">Requesting access</p>
                          <p className="font-display text-[15.5px] font-semibold text-[#172B22] truncate">
                            {req.requestingAgentName}
                          </p>
                        </div>
                      </div>

                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[#687D72] rotate-90 sm:rotate-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />

                      <div className="flex items-center gap-3 min-w-0">
                        {toAgent && <AgentIcon icon={toAgent.icon} size="md" />}
                        <div className="min-w-0">
                          <p className="text-[11.5px] text-[#687D72]">Destination agent</p>
                          <p className="font-display text-[15.5px] font-semibold text-[#172B22] truncate">
                            {req.destinationAgentName}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full plain-English disclosure */}
                  <dl className="divide-y divide-[#EFF3ED] px-6">
                    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
                      <dt className="sm:col-span-4 text-[13px] font-medium text-[#687D72]">
                        Destination origin
                      </dt>
                      <dd className="sm:col-span-8 flex items-center gap-2 text-[14px] text-[#172B22]">
                        <Globe className="h-4 w-4 shrink-0 text-[#687D72]" strokeWidth={1.65} />
                        <span className="font-mono text-[13px]">{req.destinationOrigin}</span>
                      </dd>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
                      <dt className="sm:col-span-4 text-[13px] font-medium text-[#687D72]">
                        Why this information is needed
                      </dt>
                      <dd className="sm:col-span-8 text-[14px] leading-relaxed text-[#2F453B]">
                        {req.purpose}
                      </dd>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
                      <dt className="sm:col-span-4 text-[13px] font-medium text-[#687D72]">
                        Information that will be shared
                      </dt>
                      <dd className="sm:col-span-8 text-[14px] leading-relaxed text-[#2F453B]">
                        {req.informationShared}
                      </dd>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
                      <dt className="sm:col-span-4 text-[13px] font-medium text-[#687D72]">
                        What it will do with this information
                      </dt>
                      <dd className="sm:col-span-8 text-[14px] leading-relaxed text-[#2F453B]">
                        {req.usageSummary ??
                          'Uses these details only to prepare a draft result inside My Tasks for your review. Never books, purchases, or sends messages externally.'}
                      </dd>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4">
                      <dt className="sm:col-span-4 text-[13px] font-medium text-[#687D72]">
                        Requested capabilities
                      </dt>
                      <dd className="sm:col-span-8">
                        <ul className="space-y-1.5">
                          {req.requestedCapabilities.map((cap) => (
                            <li
                              key={cap}
                              className="flex items-start gap-2 text-[14px] text-[#2F453B]"
                            >
                              <Check
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]"
                                strokeWidth={1.85}
                              />
                              <span>{cap}</span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  </dl>

                  {/* Explicit Approve / Reject controls */}
                  <div className="flex flex-col gap-3 border-t border-[#EBF0E8] bg-[#FAFBF9] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[12.5px] text-[#687D72]">
                      Task: <span className="text-[#2F453B] font-medium">{req.taskTitle}</span>
                    </p>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRejectRequest(req.id)}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D8DDD6] bg-white px-5 text-[13.5px] font-medium text-[#52695D] transition-colors hover:border-[#C2A8A8] hover:bg-[#F7F1F1] hover:text-[#6B3A3A] whitespace-nowrap"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onApproveRequest(req.id)}
                        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
                      >
                        Approve
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Permission History */}
      <section className="space-y-4" aria-labelledby="permission-history-heading">
        <div>
          <h2
            id="permission-history-heading"
            className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#172B22]"
          >
            Permission history
          </h2>
          <p className="mt-1 text-[14px] text-[#687D72]">
            Every approved, rejected, or revoked request. You can revoke approved permissions anytime.
          </p>
        </div>

        {historyRequests.length === 0 ? (
          <div className="rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] px-6 py-10 text-center text-[14px] text-[#687D72]">
            No permission decisions recorded yet.
          </div>
        ) : (
          <div className="calm-card overflow-hidden rounded-xl divide-y divide-[#EFF3ED]">
            {historyRequests.map((req) => {
              const isApproved = req.status === 'approved';
              const isRevoked = req.status === 'revoked';
              const isConfirming = confirmRevokeId === req.id;

              return (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                >
                  <div className="min-w-0">
                    <p className="font-display text-[14.5px] font-medium text-[#172B22]">
                      {req.requestingAgentName} → {req.destinationAgentName}
                    </p>
                    <p className="mt-0.5 text-[13px] text-[#687D72]">
                      <span className="font-mono text-[12px]">{req.destinationOrigin}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{req.taskTitle}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 sm:justify-end">
                    <div className="flex flex-col sm:items-end gap-0.5">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${
                          isApproved ? 'text-[#244D3A]' : 'text-[#6B3A3A]'
                        }`}
                      >
                        {isApproved ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                        )}
                        {isApproved ? 'Approved' : isRevoked ? 'Revoked' : 'Rejected'}
                      </span>
                      <span className="text-[12px] text-[#687D72] tabular-nums whitespace-nowrap">
                        {req.decidedAt ?? req.createdAt}
                      </span>
                    </div>

                    {isApproved &&
                      (isConfirming ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onRevokePermission(req.id);
                              setConfirmRevokeId(null);
                            }}
                            className="h-8 rounded-lg bg-[#7A3B3B] px-3 text-[12.5px] font-medium text-white hover:bg-[#642E2E] whitespace-nowrap"
                          >
                            Confirm revoke
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeId(null)}
                            className="h-8 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[12.5px] font-medium text-[#496054] hover:bg-[#F4F7F1] whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeId(req.id)}
                          className="h-8 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[12.5px] font-medium text-[#6B3A3A] transition-colors hover:border-[#D8BDBD] hover:bg-[#FBF6F6] whitespace-nowrap"
                        >
                          Revoke Access
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
