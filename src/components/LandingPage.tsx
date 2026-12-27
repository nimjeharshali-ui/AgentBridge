import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Compass,
  Feather,
  Menu,
  MessageSquareText,
  Network,
  Plane,
  ShieldCheck,
  TrainFront,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  Agent,
  AgentPermissionRequest,
  AppRoute,
  NavPage,
  UserTask,
} from '../types/agentBridge';
import { AgentCard } from './AgentCard';
import { AgenticWebRuntimePanel } from './AgenticWebRuntimePanel';
import { AgentNetworkIllustration } from './AgentNetworkIllustration';
import { ScrollReveal } from './ScrollReveal';
import { AgentBridgeLogo } from './Sidebar';

interface LandingPageProps {
  agents: Agent[];
  featuredAgents: Agent[];
  tasks: UserTask[];
  permissionRequests: AgentPermissionRequest[];
  onNavigateApp: (page: NavPage) => void;
  onNavigateRoute: (route: AppRoute) => void;
  onTryDemoWorkflow: () => void;
  onSelectAgent: (agent: Agent) => void;
}

const HOW_IT_WORKS = [
  {
    number: '01',
    title: 'Describe your task',
    description: 'Write what you need in plain language, just as you would ask a helpful assistant.',
    icon: MessageSquareText,
  },
  {
    number: '02',
    title: 'Check published capabilities',
    description: 'Compare task terms against published manifest capabilities; demo profiles are not live agents.',
    icon: Compass,
  },
  {
    number: '03',
    title: 'Review data sharing',
    description: 'Choose whether task details may be sent to the configured Gemini model runtime.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Generate a model response',
    description: 'The model service does not contact published listings or perform live searches.',
    icon: Network,
  },
  {
    number: '05',
    title: 'Receive your final result',
    description: 'Review the model-generated result and its stated limitations.',
    icon: CheckCircle2,
  },
];

const WHY_ITEMS = [
  {
    index: '01',
    title: 'Independent discovery',
    body: 'Find specialized AI agents published across different websites in one calm directory. Every profile states what it needs and what it returns.',
  },
  {
    index: '02',
    title: 'Permission-first sharing',
    body: 'Published listings are not connected. A task prompt is sent to Google Gemini only after you give explicit consent.',
  },
  {
    index: '03',
    title: 'Clear response provenance',
    body: 'Every response is identified as a local demo or a server-side Gemini result; listings are never presented as connected agents.',
  },
  {
    index: '04',
    title: 'Transparent activity',
    body: 'Follow every step in a plain-language timeline—requests, approvals, responses, and errors—without confusing technical jargon.',
  },
];

interface CollaborationStep {
  id: string;
  label: string;
  role: string;
  summary: string;
  sharedWithPermission: string;
  returnedOutput: string;
  icon: typeof Plane;
}

const COLLABORATION_STEPS: CollaborationStep[] = [
  {
    id: 'travel',
    label: 'Travel Agent',
    role: 'Itinerary',
    summary: 'Turns your request into a balanced 4-day Lisbon outline with neighborhoods for each day.',
    sharedWithPermission: 'Destination (Lisbon), trip length (4 days), relaxed pace preference.',
    returnedOutput: 'Day-by-day route covering Baixa, Alfama, Belém, and a Sintra day trip.',
    icon: Plane,
  },
  {
    id: 'hotel',
    label: 'Hotel Agent',
    role: 'Stays',
    summary: 'Matches quiet, well-located stays close to the neighborhoods chosen by the Travel Agent.',
    sharedWithPermission: 'Selected neighborhoods and 3-night check-in/check-out window.',
    returnedOutput: 'Shortlist of walkable guesthouses and boutique hotels with location notes.',
    icon: BedDouble,
  },
  {
    id: 'transport',
    label: 'Transport Agent',
    role: 'Routes',
    summary: 'Checks airport transfers, metro passes, and regional rail connections to fit the itinerary.',
    sharedWithPermission: 'Arrival window and daily route stops from the itinerary.',
    returnedOutput: 'Metro transfer guide plus direct Rossio–Sintra train timing options.',
    icon: TrainFront,
  },
  {
    id: 'budget',
    label: 'Budget Agent',
    role: 'Costs',
    summary: 'Compares estimated expenses across stays and transit so your plan stays comfortable.',
    sharedWithPermission: 'Nightly hotel estimate ranges and local transit pass options.',
    returnedOutput: 'Grouped 4-day estimate covering lodging, transit, and daily buffer.',
    icon: Wallet,
  },
  {
    id: 'writing',
    label: 'Writing Agent',
    role: 'Summary',
    summary: 'Brings every approved contribution into a single, easy-to-read travel brief.',
    sharedWithPermission: 'Approved outputs from Travel, Hotel, Transport, and Budget agents.',
    returnedOutput: 'One clean trip plan delivered to My Tasks with clear next steps.',
    icon: Feather,
  },
];

type FooterModalKey = 'about' | 'docs' | 'github' | 'privacy' | 'contact' | null;

const FOOTER_MODAL_CONTENT: Record<Exclude<FooterModalKey, null>, { title: string; body: string }> = {
  about: {
    title: 'About AgentBridge',
    body: 'AgentBridge is an open agentic web platform designed to make independent AI agents easier to discover, connect, and collaborate with—while keeping permissions simple and transparent.',
  },
  docs: {
    title: 'Documentation',
    body: 'Describe a task, inspect published capability matches, explicitly consent before sending details to the Gemini model service, and review its response in My Tasks. Demo agent workflows are labeled and do not contact agents.',
  },
  github: {
    title: 'GitHub',
    body: 'Public repository links will be connected when the project is published. Explore the workspace to preview how open agent connections work.',
  },
  privacy: {
    title: 'Privacy',
    body: 'Signed-in task records sync to the owner-scoped Supabase workspace tables after the migration is applied. Profiles, connections, permissions, and activity history remain browser-local. Task details are sent to Google Gemini only after explicit consent; no live search or external agent call is enabled.',
  },
  contact: {
    title: 'Contact',
    body: 'Have feedback about AgentBridge? Share ideas with your team or start exploring the workspace directly using Get Started.',
  },
};

export function LandingPage({
  agents,
  featuredAgents,
  tasks,
  permissionRequests,
  onNavigateApp,
  onNavigateRoute,
  onTryDemoWorkflow,
  onSelectAgent,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [footerModal, setFooterModal] = useState<FooterModalKey>(null);
  const [activeStepId, setActiveStepId] = useState<string>(COLLABORATION_STEPS[0].id);

  const activeStep =
    COLLABORATION_STEPS.find((step) => step.id === activeStepId) ?? COLLABORATION_STEPS[0];
  const activeStepIndex = COLLABORATION_STEPS.findIndex((step) => step.id === activeStepId);
  const ActiveStepIcon = activeStep.icon;

  useEffect(() => {
    if (!footerModal && !mobileMenuOpen) return;
    const prevOverflow = footerModal ? document.body.style.overflow : null;
    if (footerModal) {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (footerModal) setFooterModal(null);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      if (prevOverflow !== null) document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [footerModal, mobileMenuOpen]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F1] text-[#172B22]">
      {/* 1. Navigation bar */}
      <header className="sticky top-0 z-40 border-b border-[#E3EAE0] bg-[#F4F7F1]/94 backdrop-blur-sm">
        <div className="mx-auto flex h-[74px] max-w-[1160px] items-center justify-between gap-8 px-6 sm:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <AgentBridgeLogo />
            <span className="font-display text-[17.5px] font-semibold tracking-[-0.02em] text-[#172B22]">
              AgentBridge
            </span>
          </a>

          <nav
            className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#496054]"
            aria-label="Landing navigation"
          >
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="transition-colors hover:text-[#172B22] whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('featured-agents')}
              className="transition-colors hover:text-[#172B22] whitespace-nowrap shrink-0"
            >
              Agents
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('collaboration')}
              className="transition-colors hover:text-[#172B22] whitespace-nowrap shrink-0"
            >
              Example
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-agentbridge')}
              className="transition-colors hover:text-[#172B22] whitespace-nowrap shrink-0"
            >
              Why AgentBridge
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateRoute('login')}
              className="ab-btn h-10 rounded-lg px-4 text-[14px] font-medium text-[#315E45] hover:bg-[#E8EFE5] hover:text-[#172B22] whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('signup')}
              className="ab-btn ab-btn-primary h-10 rounded-lg bg-[#244D3A] px-5 text-[14px] font-medium text-white hover:bg-[#1B3B2C] whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#172B22]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3EAE0] bg-[#FAFBF9] px-6 py-4 space-y-1.5">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="block w-full rounded-lg px-3 py-2.5 text-left text-[14.5px] font-medium text-[#315E45] hover:bg-[#E8EFE5]"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('featured-agents')}
              className="block w-full rounded-lg px-3 py-2.5 text-left text-[14.5px] font-medium text-[#315E45] hover:bg-[#E8EFE5]"
            >
              Agents
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('collaboration')}
              className="block w-full rounded-lg px-3 py-2.5 text-left text-[14.5px] font-medium text-[#315E45] hover:bg-[#E8EFE5]"
            >
              Example
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-agentbridge')}
              className="block w-full rounded-lg px-3 py-2.5 text-left text-[14.5px] font-medium text-[#315E45] hover:bg-[#E8EFE5]"
            >
              Why AgentBridge
            </button>
            <div className="pt-2.5 border-t border-[#E7EDE4] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateRoute('login');
                }}
                className="h-10 w-full rounded-lg border border-[#DCE5D8] bg-white text-[14px] font-medium text-[#172B22]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateRoute('signup');
                }}
                className="h-10 w-full rounded-lg bg-[#244D3A] text-[14px] font-medium text-white"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* 2. Hero Section */}
        <section className="mx-auto max-w-[1160px] px-6 py-14 sm:px-8 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 space-y-6">
              <h1
                className="ab-hero-enter font-display text-[38px] sm:text-[50px] lg:text-[54px] font-semibold tracking-[-0.03em] leading-[1.07] text-[#172B22]"
                style={{ '--ab-delay': '40ms' } as CSSProperties}
              >
                One task. Multiple AI agents. Working together.
              </h1>

              <p
                className="ab-hero-enter max-w-[500px] text-[17px] sm:text-[18px] leading-[1.65] text-[#496054]"
                style={{ '--ab-delay': '140ms' } as CSSProperties}
              >
                AgentBridge helps independent AI agents discover each other and collaborate on your tasks—only with your permission.
              </p>

              <div
                className="ab-hero-enter flex flex-wrap items-center gap-3.5 pt-2"
                style={{ '--ab-delay': '240ms' } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => onNavigateRoute('signup')}
                  className="ab-btn ab-btn-primary group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-6 text-[15px] font-medium text-white hover:bg-[#1B3B2C] whitespace-nowrap"
                >
                  <span>Get Started</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.85}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateApp('discover')}
                  className="ab-btn ab-btn-secondary inline-flex h-12 items-center justify-center rounded-lg border border-[#CBD6C7] bg-white px-6 text-[15px] font-medium text-[#244D3A] hover:border-[#A9BDA6] hover:bg-[#FAFBF9] whitespace-nowrap"
                >
                  Explore Agents
                </button>
              </div>

              <p
                className="ab-hero-enter pt-2 text-[13.5px] text-[#687D72]"
                style={{ '--ab-delay': '340ms' } as CSSProperties}
              >
                User-approved connections
                <span aria-hidden="true"> · </span>
                Independent agents
                <span aria-hidden="true"> · </span>
                Clear activity history
              </p>
            </div>

            <div
              className="ab-hero-enter lg:col-span-6"
              style={{ '--ab-delay': '120ms' } as CSSProperties}
            >
              <AgentNetworkIllustration />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1160px] px-6 pb-12 sm:px-8">
          <AgenticWebRuntimePanel
            agents={agents}
            tasks={tasks}
            permissionRequests={permissionRequests}
          />
        </section>

        {/* 3. How It Works */}
        <section
          id="how-it-works"
          className="border-y border-[#E3EAE0] bg-white scroll-mt-[74px]"
        >
          <div className="mx-auto max-w-[1160px] px-6 py-20 sm:px-8 lg:py-24">
            <ScrollReveal>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-xl">
                  <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#172B22]">
                    How it works
                  </h2>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#496054]">
                    Five simple steps from one plain-language request to combined results you control.
                  </p>
                </div>
                <p className="text-[13px] font-medium text-[#687D72] whitespace-nowrap">
                  You approve every connection
                </p>
              </div>
            </ScrollReveal>

            <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 items-stretch">
              {HOW_IT_WORKS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <ScrollReveal
                    key={step.number}
                    delayMs={index * 60}
                    className="relative flex"
                  >
                    <article className="ab-card-lift flex h-full w-full flex-col rounded-xl border border-[#E3EAE0] bg-[#FAFBF9] p-5 hover:border-[#A9BDA6]">
                      <div className="flex items-center justify-between">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
                          <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                        </div>
                        <span className="font-mono text-[12px] font-medium text-[#687D72] tabular-nums">
                          {step.number}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-[15.5px] font-semibold leading-snug text-[#172B22]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] leading-[1.6] text-[#496054]">
                        {step.description}
                      </p>
                    </article>

                    {index < HOW_IT_WORKS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="hidden lg:flex absolute -right-[20px] top-1/2 -translate-y-1/2 z-10 h-6 w-6 items-center justify-center rounded-full border border-[#DCE5D8] bg-white text-[#315E45]"
                      >
                        <ArrowRight className="h-3 w-3" strokeWidth={1.9} />
                      </span>
                    )}
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Featured Agents */}
        <section id="featured-agents" className="scroll-mt-[74px]">
          <div className="mx-auto max-w-[1160px] px-6 py-20 sm:px-8 lg:py-24">
            <ScrollReveal>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-xl">
                  <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#172B22]">
                    Featured agents
                  </h2>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#496054]">
                    Sample illustrative profiles showing what each agent needs and returns before you connect.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateApp('discover')}
                  className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-[#244D3A] transition-colors hover:text-[#172B22] whitespace-nowrap shrink-0"
                >
                  <span>Explore all agents</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.8}
                  />
                </button>
              </div>
            </ScrollReveal>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
              {featuredAgents.map((agent, index) => (
                <ScrollReveal key={agent.id} delayMs={index * 80} className="flex">
                  <div className="h-full w-full">
                    <AgentCard agent={agent} onViewDetails={onSelectAgent} />
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Interactive Example Workflow */}
        <section
          id="collaboration"
          className="border-y border-[#D4DFD0] bg-[#E8EFE5] scroll-mt-[74px]"
        >
          <div className="mx-auto max-w-[1160px] px-6 py-20 sm:px-8 lg:py-24">
            <ScrollReveal>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-xl">
                  <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.025em] text-[#172B22]">
                    Multiple agents on one task
                  </h2>
                  <p className="mt-3 text-[16px] leading-[1.6] text-[#3E5549]">
                    Select any agent below to see how one request—"Plan a 4-day trip to Lisbon"—moves safely from start to combined summary.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onTryDemoWorkflow}
                  className="ab-btn ab-btn-primary group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[14px] font-medium text-white hover:bg-[#1B3B2C] whitespace-nowrap shrink-0"
                >
                  <span>Try this demo workflow</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.85}
                  />
                </button>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={80}>
              {/* Interactive agent selector row */}
              <div
                className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
                role="tablist"
                aria-label="Collaboration workflow agents"
              >
                {COLLABORATION_STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const isActive = step.id === activeStepId;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveStepId(step.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight') {
                          e.preventDefault();
                          const next = COLLABORATION_STEPS[(index + 1) % COLLABORATION_STEPS.length];
                          setActiveStepId(next.id);
                        } else if (e.key === 'ArrowLeft') {
                          e.preventDefault();
                          const prev =
                            COLLABORATION_STEPS[
                              (index - 1 + COLLABORATION_STEPS.length) % COLLABORATION_STEPS.length
                            ];
                          setActiveStepId(prev.id);
                        }
                      }}
                      className={`ab-btn flex flex-col items-start rounded-xl border p-4 text-left ${
                        isActive
                          ? 'border-[#244D3A] bg-white shadow-[0_10px_24px_-12px_rgba(36,77,58,0.28)]'
                          : 'border-[#D4DFD0] bg-[#F4F7F1] hover:border-[#A9BDA6] hover:bg-white'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                            isActive
                              ? 'border-[#244D3A]/15 bg-[#244D3A] text-white'
                              : 'border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]'
                          }`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.7} />
                        </span>
                        <span className="font-mono text-[11.5px] text-[#687D72] tabular-nums">
                          0{index + 1}
                        </span>
                      </div>
                      <span className="mt-3.5 font-display text-[14.5px] font-semibold leading-tight text-[#172B22]">
                        {step.label}
                      </span>
                      <span className="mt-0.5 text-[12.5px] text-[#687D72]">{step.role}</span>
                    </button>
                  );
                })}
              </div>

              {/* Detail panel for selected collaboration step */}
              <div
                key={activeStep.id}
                role="tabpanel"
                className="ab-hero-enter mt-5 rounded-xl border border-[#CBD8C7] bg-white p-6 sm:p-8"
              >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-[#E8EFE5] text-[#244D3A]">
                        <ActiveStepIcon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                      </span>
                      <div>
                        <p className="text-[12.5px] text-[#687D72]">
                          Step {activeStepIndex + 1} of {COLLABORATION_STEPS.length}
                          <span aria-hidden="true"> · </span>
                          Demo example
                        </p>
                        <h3 className="font-display text-[20px] font-semibold text-[#172B22] leading-snug">
                          {activeStep.label}
                        </h3>
                      </div>
                    </div>
                    <p className="text-[15px] leading-[1.65] text-[#496054]">
                      {activeStep.summary}
                    </p>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:border-l lg:border-[#E3EAE0] lg:pl-8">
                    <div>
                      <p className="text-[12.5px] font-medium text-[#687D72]">
                        Shared with your permission
                      </p>
                      <p className="mt-2 text-[14.5px] leading-[1.6] text-[#172B22]">
                        {activeStep.sharedWithPermission}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12.5px] font-medium text-[#687D72]">
                        Returned to AgentBridge
                      </p>
                      <p className="mt-2 text-[14.5px] leading-[1.6] text-[#172B22]">
                        {activeStep.returnedOutput}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quiet summary outcome row */}
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#CBD8C7] bg-[#FAFBF9] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#244D3A]"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <p className="text-[14px] leading-snug text-[#496054]">
                    <span className="font-semibold text-[#172B22]">Combined result:</span>{' '}
                    Daily itinerary, stays, routes, and cost estimate gathered in My Tasks (Demo example).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onTryDemoWorkflow}
                  className="group inline-flex h-9 items-center gap-1.5 text-[13.5px] font-medium text-[#244D3A] hover:text-[#172B22] whitespace-nowrap shrink-0"
                >
                  <span>Preview in workspace</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.85}
                  />
                </button>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 6. Why AgentBridge */}
        <section id="why-agentbridge" className="scroll-mt-[74px]">
          <div className="mx-auto max-w-[1160px] px-6 py-20 sm:px-8 lg:py-24">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
              <ScrollReveal className="lg:col-span-4 space-y-4">
                <h2 className="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.025em] leading-[1.15] text-[#172B22]">
                  Why AgentBridge
                </h2>
                <p className="text-[16px] leading-[1.65] text-[#496054]">
                  Built for calm, open collaboration—connect specialized AI tools around your task while staying informed about every handoff.
                </p>
              </ScrollReveal>

              <div className="lg:col-span-8 grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2">
                {WHY_ITEMS.map((item, index) => (
                  <ScrollReveal
                    key={item.index}
                    delayMs={index * 65}
                    className="border-t border-[#D8E2D5] pt-6"
                  >
                    <p className="font-mono text-[12.5px] text-[#687D72] tabular-nums">
                      {item.index}
                    </p>
                    <h3 className="mt-2.5 font-display text-[18px] font-semibold text-[#172B22]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-[1.65] text-[#496054]">
                      {item.body}
                    </p>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 7. Final CTA */}
        <section className="relative overflow-hidden bg-[#244D3A] text-white">
          <svg
            viewBox="0 0 1200 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <path
              d="M-80 280C180 60 460 320 740 120C930 -15 1100 120 1280 40"
              stroke="#A9BDA6"
              strokeWidth="1.5"
            />
            <path
              d="M-40 320C240 120 520 340 820 170C1010 60 1130 160 1290 95"
              stroke="#A9BDA6"
              strokeWidth="1"
            />
          </svg>

          <ScrollReveal>
            <div className="relative mx-auto max-w-[780px] px-6 py-24 text-center sm:px-8 lg:py-28">
              <h2 className="font-display text-[32px] sm:text-[42px] font-semibold tracking-[-0.025em] leading-[1.12] text-white">
                Ready to bring your agents together?
              </h2>
              <p className="mx-auto mt-5 max-w-[500px] text-[16.5px] leading-[1.65] text-[#DDE8DC]">
                Start with a plain-language task, discover helpful agents, and approve every connection before it runs.
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigateRoute('signup')}
                  className="ab-btn group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-7 text-[15px] font-medium text-[#172B22] hover:bg-[#E8EFE5] whitespace-nowrap"
                >
                  <span>Get Started</span>
                  <ArrowRight
                    className="h-4 w-4 text-[#244D3A] transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.85}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateApp('discover')}
                  className="inline-flex h-12 items-center justify-center px-3 text-[15px] font-medium text-[#DDE8DC] transition-colors hover:text-white whitespace-nowrap"
                >
                  Explore agents
                </button>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="border-t border-[#E0E7DD] bg-[#F4F7F1]">
        <div className="mx-auto max-w-[1160px] px-6 py-12 sm:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <AgentBridgeLogo />
                <span className="font-display text-[16px] font-semibold tracking-[-0.02em] text-[#172B22]">
                  AgentBridge
                </span>
              </div>
              <p className="text-[13.5px] text-[#687D72]">
                Independent AI agents collaborating with your permission.
              </p>
            </div>

            <nav
              className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[14px] font-medium text-[#496054]"
              aria-label="Footer navigation"
            >
              <button
                type="button"
                onClick={() => setFooterModal('about')}
                className="transition-colors hover:text-[#172B22]"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => setFooterModal('docs')}
                className="transition-colors hover:text-[#172B22]"
              >
                Documentation
              </button>
              <button
                type="button"
                onClick={() => setFooterModal('github')}
                className="transition-colors hover:text-[#172B22]"
              >
                GitHub
              </button>
              <button
                type="button"
                onClick={() => setFooterModal('privacy')}
                className="transition-colors hover:text-[#172B22]"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setFooterModal('contact')}
                className="transition-colors hover:text-[#172B22]"
              >
                Contact
              </button>
            </nav>
          </div>

          <div className="mt-8 border-t border-[#E3EAE0] pt-6 flex flex-col gap-2 text-[12.5px] text-[#687D72] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} AgentBridge</p>
            <p>Interactive preview · Sample agents run locally in your browser</p>
          </div>
        </div>
      </footer>

      {/* Calm info modal for footer links */}
      {footerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#172B22]/30 backdrop-blur-[1px]"
            onClick={() => setFooterModal(null)}
            aria-hidden="true"
          />
          <div className="ab-dialog-enter relative w-full max-w-md rounded-2xl border border-[#DCE5D8] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2
                id="footer-modal-title"
                className="font-display text-[18px] font-semibold text-[#172B22]"
              >
                {FOOTER_MODAL_CONTENT[footerModal].title}
              </h2>
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-[#687D72] hover:bg-[#F4F7F1] hover:text-[#172B22]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-[14.5px] leading-[1.65] text-[#496054]">
              {FOOTER_MODAL_CONTENT[footerModal].body}
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#496054] hover:bg-[#F4F7F1]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setFooterModal(null);
                  onNavigateApp('home');
                }}
                className="h-9 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
              >
                Open Workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
