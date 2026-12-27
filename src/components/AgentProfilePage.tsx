import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Globe,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import type { Agent, NavPage } from '../types/agentBridge';
import {
  BEGINNER_GLOSSARY,
  getAgentConnectionLabel,
  getAgentProfileMeta,
} from '../utils/agentProfileMeta';
import { AgentIcon } from './AgentIcon';

interface AgentProfilePageProps {
  agent: Agent;
  onBack: () => void;
  onRequestConnection: (agentId: string) => void;
  onDisconnect: (agentId: string) => void;
  onTryTask: (samplePrompt: string, category: Agent['category']) => void;
  onNavigate: (page: NavPage) => void;
}

export function AgentProfilePage({
  agent,
  onBack,
  onRequestConnection,
  onDisconnect,
  onTryTask,
  onNavigate,
}: AgentProfilePageProps) {
  const meta = getAgentProfileMeta(agent);
  const connectionLabel = getAgentConnectionLabel(agent);
  const isPending = !agent.connected && agent.connectionStatus === 'pending';
  const listingLabel =
    agent.listingType === 'published' ? 'Published Agent' : 'Demo Agent';

  return (
    <div className="mx-auto max-w-[1000px] space-y-8 pb-16">
      {/* Back navigation */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#496054] transition-colors hover:text-[#172B22]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
        <span>Back to Discover Agents</span>
      </button>

      {/* Header Card with primary Request Connection action */}
      <section className="calm-card rounded-xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <AgentIcon icon={agent.icon} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <p className="text-[12.5px] text-[#687D72]">
                <span>{agent.category}</span>
                <span aria-hidden="true"> · </span>
                <span
                  className={
                    agent.listingType === 'published'
                      ? 'font-medium text-[#244D3A]'
                      : ''
                  }
                >
                  {listingLabel}
                </span>
                <span aria-hidden="true"> · </span>
                <span className={agent.connected ? 'font-medium text-[#244D3A]' : ''}>
                  {connectionLabel}
                </span>
              </p>

              <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em] leading-tight text-[#172B22]">
                {agent.name}
              </h1>

              <p className="max-w-xl text-[15px] leading-[1.6] text-[#496054]">
                {agent.whatItDoes}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 shrink-0 md:items-end">
            {agent.connected ? (
              <button
                type="button"
                onClick={() => onDisconnect(agent.id)}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D8BDBD] bg-white px-5 text-[13.5px] font-medium text-[#6B3A3A] transition-colors hover:bg-[#FBF6F6] whitespace-nowrap"
              >
                Disconnect
              </button>
            ) : isPending ? (
              <button
                type="button"
                onClick={() => onNavigate('trust')}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#CBD8C7] bg-[#EDF3EB] px-5 text-[13.5px] font-medium text-[#172B22] transition-colors hover:bg-[#DCE7D7] whitespace-nowrap"
              >
                <Clock3 className="h-4 w-4 text-[#244D3A]" strokeWidth={1.85} />
                <span>Review in Trust Center</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequestConnection(agent.id)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] whitespace-nowrap"
              >
                <span>Request Connection</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onTryTask(agent.samplePrompt, agent.category)}
              className="text-[13px] font-medium text-[#244D3A] hover:underline whitespace-nowrap"
            >
              Try example task on Home
            </button>
          </div>
        </div>

        {/* Beginner explanation: Why connect */}
        <div className="mt-6 border-t border-[#EFF3ED] pt-5">
          <p className="text-[12.5px] font-medium text-[#244D3A]">
            Why connect this agent?
          </p>
          <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#2F453B]">
            {meta.whyConnect}
          </p>
        </div>
      </section>

      {/* Main 2-column detail layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Overview */}
          <section className="calm-card rounded-xl p-6 space-y-3">
            <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
              1. Overview
            </h2>
            <p className="text-[14.5px] leading-[1.65] text-[#2F453B]">
              {agent.fullDescription}
            </p>
            <div className="border-t border-[#EFF3ED] pt-3.5 text-[13.5px] text-[#496054]">
              <span className="font-medium text-[#172B22]">Example task: </span>
              &ldquo;{agent.samplePrompt}&rdquo;
            </div>
          </section>

          {/* 2. Capabilities */}
          <section className="calm-card rounded-xl p-6 space-y-3.5">
            <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
              2. Capabilities
            </h2>
            <p className="text-[13.5px] text-[#687D72]">
              What this agent is designed to help you with inside an approved task.
            </p>
            <ul className="space-y-2.5 pt-1">
              {agent.capabilities.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-2.5 text-[14px] leading-[1.55] text-[#2F453B]"
                >
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#244D3A]"
                    strokeWidth={2}
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Required Inputs & 4. Expected Outputs */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <section className="calm-card rounded-xl p-6 space-y-2.5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                3. Required inputs
              </h2>
              <p className="text-[14px] leading-[1.6] text-[#2F453B]">
                {agent.infoNeeded}
              </p>
              <p className="pt-2 text-[12.5px] leading-[1.55] text-[#687D72]">
                Plain English: Inputs are simply the details you choose to share for a task—nothing else is read.
              </p>
            </section>

            <section className="calm-card rounded-xl p-6 space-y-2.5">
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                4. Expected outputs
              </h2>
              <p className="text-[14px] leading-[1.6] text-[#2F453B]">
                {agent.resultProvided}
              </p>
              <p className="pt-2 text-[12.5px] leading-[1.55] text-[#687D72]">
                Plain English: Outputs are the readable summary, list, or draft returned inside My Tasks.
              </p>
            </section>
          </div>

          {/* 5. Limitations */}
          <section className="calm-card rounded-xl p-6 space-y-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[#6B5A32]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <h2 className="font-display text-[17px] font-semibold text-[#172B22]">
                5. Limitations
              </h2>
            </div>
            <ul className="space-y-2 text-[14px] leading-[1.6] text-[#496054]">
              {meta.limitations.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A9BDA6]"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Right Column: Publisher, Website origin, Connection status, Glossary */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 6. Publisher Information */}
          <section className="calm-card rounded-xl p-5 space-y-2">
            <h2 className="font-display text-[15px] font-semibold text-[#172B22]">
              6. Publisher information
            </h2>
            <p className="text-[14.5px] font-medium text-[#172B22]">
              {agent.provider}
            </p>
            <p className="text-[13px] leading-[1.55] text-[#687D72]">
              {meta.publisherSummary}
            </p>
          </section>

          {/* 7. Website Origin */}
          <section className="calm-card rounded-xl p-5 space-y-2">
            <h2 className="font-display text-[15px] font-semibold text-[#172B22]">
              7. Website origin
            </h2>
            <p className="flex items-center gap-2 font-mono text-[13px] text-[#172B22] break-all">
              <Globe className="h-4 w-4 shrink-0 text-[#315E45]" strokeWidth={1.65} />
              <span>{agent.origin}</span>
            </p>
            <p className="text-[12.5px] leading-[1.55] text-[#687D72]">
              A website origin shows where an independent agent lives. Domains ending in <span className="font-mono">.example</span> are safe placeholder demo addresses—not live external websites.
            </p>
          </section>

          {/* 8. Connection Status */}
          <section className="calm-card rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#244D3A]"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <h2 className="font-display text-[15px] font-semibold text-[#172B22]">
                8. Connection status
              </h2>
            </div>

            <div>
              <p className="text-[14.5px] font-semibold text-[#172B22]">
                {connectionLabel}
              </p>
              <p className="mt-1 text-[13px] leading-[1.55] text-[#496054]">
                {agent.connected
                  ? 'A verified live connection is active. You can disconnect anytime.'
                  : isPending
                    ? 'A permission request is waiting for your review in Trust Center. Nothing has connected yet.'
                    : 'No verified connection transport is configured. No task details are shared with this listing.'}
              </p>
            </div>

            {agent.lastCommunication && (
              <p className="border-t border-[#EFF3ED] pt-2.5 text-[12px] text-[#687D72] tabular-nums">
                Last activity: {agent.lastCommunication}
              </p>
            )}
          </section>

          {/* Beginner Glossary */}
          <section className="rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle
                className="h-4 w-4 shrink-0 text-[#315E45]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h2 className="font-display text-[14.5px] font-semibold text-[#172B22]">
                Quick terms explained
              </h2>
            </div>
            <dl className="space-y-3 text-[12.5px] leading-[1.55]">
              {BEGINNER_GLOSSARY.map((item) => (
                <div key={item.term}>
                  <dt className="font-semibold text-[#172B22]">{item.term}</dt>
                  <dd className="mt-0.5 text-[#687D72]">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
