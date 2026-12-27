import { ArrowRight, Check, Globe, Loader2, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  discoverAgenticWebSite,
  getAgentSourceKind,
  verifyAgentConnection,
} from '../services/agenticWebService';
import type { Agent, AgentCategory } from '../types/agentBridge';
import {
  getAgentConnectionLabel,
  getAgentProfileMeta,
} from '../utils/agentProfileMeta';
import { AgentIcon } from './AgentIcon';

interface DiscoverAgentsViewProps {
  agents: Agent[];
  onToggleConnect: (agentId: string) => void;
  onSelectAgent: (agent: Agent) => void;
  onAddPublishedAgents?: (agents: Agent[], manifestUrl: string) => void;
  onRemovePublishedAgent?: (agentId: string) => void;
}

const CATEGORIES: ('All' | AgentCategory)[] = [
  'All',
  'Travel',
  'Research',
  'Writing',
  'Planning',
  'Finance',
  'Support',
];

const SEARCH_HINTS = ['trip', 'hotel', 'budget', 'email', 'policy'];

type ListingFilter = 'all' | 'demo' | 'published';

type CapabilityFilterId =
  | 'all'
  | 'itinerary'
  | 'stays'
  | 'transport'
  | 'summaries'
  | 'drafting'
  | 'planning';

type SortOption = 'featured' | 'name-asc' | 'name-desc' | 'category' | 'status';

const CAPABILITY_FILTERS: {
  id: CapabilityFilterId;
  label: string;
  pattern?: RegExp;
}[] = [
  { id: 'all', label: 'All capabilities' },
  {
    id: 'itinerary',
    label: 'Itineraries & daily plans',
    pattern: /sightseeing|neighborhood|itinerar|coordinate dates|daily schedule/i,
  },
  {
    id: 'stays',
    label: 'Stays & cost comparisons',
    pattern: /stay|nightly|price|cancellation|expense|cost|buffer|budget/i,
  },
  {
    id: 'transport',
    label: 'Routes & transfers',
    pattern: /train|flight|transfer|transit|route|duration/i,
  },
  {
    id: 'summaries',
    label: 'Summaries & plain English',
    pattern: /condense|brief|plain english|translate|simplify|related facts|open questions/i,
  },
  {
    id: 'drafting',
    label: 'Emails & reply drafting',
    pattern: /draft|email|response|reply|tone|faq|polite/i,
  },
  {
    id: 'planning',
    label: 'Timelines & checklists',
    pattern: /big goals|small steps|sequence|meeting agenda|deadline|questions before signing/i,
  },
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'featured', label: 'Featured first' },
  { id: 'name-asc', label: 'Name (A–Z)' },
  { id: 'name-desc', label: 'Name (Z–A)' },
  { id: 'category', label: 'Category (A–Z)' },
  { id: 'status', label: 'Published first' },
];

interface DiscoverAgentCardProps {
  agent: Agent;
  onViewProfile: (agent: Agent) => void;
  onRefreshPublished?: (agent: Agent) => void;
  onRemovePublished?: (agentId: string) => void;
  refreshing?: boolean;
}

function DiscoverAgentCard({
  agent,
  onViewProfile,
  onRefreshPublished,
  onRemovePublished,
  refreshing,
}: DiscoverAgentCardProps) {
  const connectionLabel = getAgentConnectionLabel(agent);
  const sourceKind = getAgentSourceKind(agent);
  const sourceBadgeClass =
    sourceKind === 'Local'
      ? 'border-[#CBD8C7] bg-[#EDF3EB] text-[#244D3A]'
      : sourceKind === 'External'
        ? 'border-[#C5D5E0] bg-[#EEF4F8] text-[#234A63]'
        : 'border-[#DCE5D8] bg-[#FAFBF9] text-[#687D72]';

  return (
    <article className="calm-card calm-card-interactive flex h-full flex-col rounded-xl p-6">
      {/* Agent icon, name, category & honest Local/Demo/External source badges */}
      <div className="flex items-start gap-3.5">
        <AgentIcon icon={agent.icon} />
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-[16px] font-semibold leading-snug text-[#172B22]">
              {agent.name}
            </h3>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${sourceBadgeClass}`}
            >
              {sourceKind}
            </span>
          </div>
          <p className="mt-0.5 text-[12.5px] text-[#687D72]">
            <span className="font-medium text-[#315E45]">{agent.category}</span>
            <span aria-hidden="true"> · </span>
            <span className={agent.listingType === 'published' ? 'text-[#244D3A] font-medium' : ''}>
              {agent.listingType === 'published' ? 'Published OAW Agent' : 'Demo Agent'}
            </span>
          </p>
          <p className="mt-0.5 text-[12px] text-[#687D72]">
            Status:{' '}
            <span className={agent.connected ? 'text-[#244D3A] font-medium' : ''}>
              {connectionLabel}
            </span>
          </p>
          {agent.agenticWeb?.networkUrl && (
            <p className="mt-0.5 truncate font-mono text-[11px] text-[#687D72]" title={agent.agenticWeb.networkUrl}>
              {agent.agenticWeb.networkUrl}
            </p>
          )}
        </div>
      </div>

      {/* Clear short description */}
      <p className="mt-4 text-[14px] leading-[1.6] text-[#2F453B]">
        {agent.whatItDoes}
      </p>

      {/* Main capabilities */}
      <div className="mt-4">
        <p className="text-[12px] font-medium text-[#687D72]">Main capabilities</p>
        <ul className="mt-1.5 space-y-1">
          {agent.capabilities.map((cap) => (
            <li
              key={cap}
              className="flex items-start gap-2 text-[13px] leading-snug text-[#496054]"
            >
              <Check
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5C7A68]"
                strokeWidth={2}
              />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Required input & expected output */}
      <dl className="mt-4 flex-1 space-y-2.5 border-t border-[#EFF3ED] pt-4 text-[13px] leading-[1.5]">
        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Needs from you</dt>
          <dd className="mt-0.5 text-[#496054]">{agent.infoNeeded}</dd>
        </div>
        <div>
          <dt className="text-[12px] font-medium text-[#687D72]">Provides</dt>
          <dd className="mt-0.5 text-[#496054]">{agent.resultProvided}</dd>
        </div>
      </dl>

      {/* Publisher & origin + View Profile */}
      <div className="mt-5 space-y-4 border-t border-[#EFF3ED] pt-4">
        <div className="flex items-center gap-2 text-[12.5px] text-[#687D72] min-w-0">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#73887D]" strokeWidth={1.65} />
          <span className="truncate">
            {agent.provider} · <span className="font-mono text-[12px]">{agent.origin}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewProfile(agent)}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13px] font-medium text-[#172B22] transition-colors hover:border-[#244D3A]/50 hover:bg-[#F4F7F1]"
          >
            <span>View Details</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={1.85} />
          </button>
          {agent.listingType === 'published' && agent.agenticWeb && onRefreshPublished && (
            <button
              type="button"
              disabled={refreshing}
              onClick={() => onRefreshPublished(agent)}
              aria-label={`Refresh manifest for ${agent.name}`}
              title="Refresh manifest"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#496054] transition-colors hover:border-[#244D3A]/50 hover:bg-[#F4F7F1] hover:text-[#172B22] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.85} />
            </button>
          )}
          {agent.listingType === 'published' && onRemovePublished && (
            <button
              type="button"
              onClick={() => onRemovePublished(agent.id)}
              aria-label={`Remove ${agent.name}`}
              title="Remove discovered agent"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5D8] bg-white text-[#687D72] transition-colors hover:border-[#D8BDBD] hover:bg-[#FBF6F6] hover:text-[#6B3A3A]"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function DiscoverAgentsView({
  agents,
  onSelectAgent,
  onAddPublishedAgents,
  onRemovePublishedAgent,
}: DiscoverAgentsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | AgentCategory>('All');
  const [capabilityFilter, setCapabilityFilter] = useState<CapabilityFilterId>('all');
  const [listingFilter, setListingFilter] = useState<ListingFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [siteUrl, setSiteUrl] = useState('');
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [refreshingAgentId, setRefreshingAgentId] = useState<string | null>(null);
  const [discoveryApproval, setDiscoveryApproval] = useState<{
    origin: string;
    purpose: string;
  } | null>(null);
  const approvalResolverRef = useRef<((approved: boolean) => void) | null>(null);
  const [discoverFeedback, setDiscoverFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const requestDiscoveryApproval = (origin: string, purpose: string) =>
    new Promise<boolean>((resolve) => {
      approvalResolverRef.current = resolve;
      setDiscoveryApproval({ origin, purpose });
    });

  const answerDiscoveryApproval = (approved: boolean) => {
    const resolve = approvalResolverRef.current;
    approvalResolverRef.current = null;
    setDiscoveryApproval(null);
    resolve?.(approved);
  };

  const handleDiscoverUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!siteUrl.trim() || discoverBusy) return;
    setDiscoverBusy(true);
    setDiscoverFeedback(null);

    const result = await discoverAgenticWebSite(siteUrl, requestDiscoveryApproval);
    setDiscoverBusy(false);

    if (!result.ok) {
      setDiscoverFeedback({ kind: 'error', message: result.error });
      return;
    }

    onAddPublishedAgents?.(result.agents, result.manifestUrl);
    setDiscoverFeedback({
      kind: 'success',
      message: `Discovered ${result.agents.length} published ${result.agents.length === 1 ? 'network' : 'networks'} from ${result.manifestUrl}. Full runtime validation occurs before execution.`,
    });
    setSiteUrl('');
    setListingFilter('published');
  };

  const handleRefreshPublishedAgent = async (agent: Agent) => {
    const targetUrl = agent.agenticWeb?.networkUrl || agent.agenticWeb?.manifestUrl;
    if (!targetUrl || refreshingAgentId) return;
    setRefreshingAgentId(agent.id);
    setDiscoverFeedback(null);

    const verification = await verifyAgentConnection(agent, requestDiscoveryApproval);
    if (!verification.ok) {
      setRefreshingAgentId(null);
      setDiscoverFeedback({
        kind: 'error',
        message: `Could not verify ${agent.name}: ${verification.error}`,
      });
      return;
    }

    const result = await discoverAgenticWebSite(targetUrl, requestDiscoveryApproval);
    setRefreshingAgentId(null);

    if (!result.ok) {
      setDiscoverFeedback({
        kind: 'error',
        message: `Could not refresh ${agent.name}: ${result.error}`,
      });
      return;
    }

    onAddPublishedAgents?.(result.agents, result.manifestUrl);
    setDiscoverFeedback({
      kind: 'success',
      message: `Verified and refreshed ${agent.name} in ${verification.latencyMs} ms from ${result.manifestUrl}.`,
    });
  };

  const isDefaultView =
    !query.trim() &&
    category === 'All' &&
    capabilityFilter === 'all' &&
    listingFilter === 'all' &&
    sortBy === 'featured';

  const featuredAgents = useMemo(
    () => agents.filter((a) => a.featuredOnHome).slice(0, 3),
    [agents]
  );

  const filteredAgents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeCap = CAPABILITY_FILTERS.find((c) => c.id === capabilityFilter);

    const matches = agents.filter((agent) => {
      const meta = getAgentProfileMeta(agent);
      const matchesCat = category === 'All' || agent.category === category;
      const matchesListing =
        listingFilter === 'all' || agent.listingType === listingFilter;
      const matchesCapability =
        !activeCap?.pattern ||
        agent.capabilities.some((cap) => activeCap.pattern!.test(cap));
      const matchesQuery =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.category.toLowerCase().includes(q) ||
        agent.whatItDoes.toLowerCase().includes(q) ||
        agent.shortTagline.toLowerCase().includes(q) ||
        agent.samplePrompt.toLowerCase().includes(q) ||
        agent.infoNeeded.toLowerCase().includes(q) ||
        agent.resultProvided.toLowerCase().includes(q) ||
        agent.provider.toLowerCase().includes(q) ||
        agent.origin.toLowerCase().includes(q) ||
        agent.capabilities.some((cap) => cap.toLowerCase().includes(q)) ||
        meta.taskKeywords.some((kw) => kw.includes(q) || q.includes(kw));
      return matchesCat && matchesListing && matchesCapability && matchesQuery;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'category') {
        const catCmp = a.category.localeCompare(b.category);
        return catCmp !== 0 ? catCmp : a.name.localeCompare(b.name);
      }
      if (sortBy === 'status') {
        const statusCmp =
          (a.listingType === 'published' ? 0 : 1) -
          (b.listingType === 'published' ? 0 : 1);
        return statusCmp !== 0 ? statusCmp : a.name.localeCompare(b.name);
      }
      // featured first
      const featCmp = (a.featuredOnHome ? 0 : 1) - (b.featuredOnHome ? 0 : 1);
      return featCmp !== 0 ? featCmp : a.name.localeCompare(b.name);
    });
  }, [agents, query, category, capabilityFilter, listingFilter, sortBy]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    category !== 'All' ||
    capabilityFilter !== 'all' ||
    listingFilter !== 'all' ||
    sortBy !== 'featured';

  const clearAllFilters = () => {
    setQuery('');
    setCategory('All');
    setCapabilityFilter('all');
    setListingFilter('all');
    setSortBy('featured');
  };

  const otherAgents = useMemo(
    () => agents.filter((a) => !a.featuredOnHome),
    [agents]
  );

  return (
    <div className="mx-auto max-w-[1080px] space-y-10 pb-16">
      {/* Header */}
      <section className="space-y-2.5 pt-2 max-w-[650px]">
        <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] leading-[1.15] text-[#172B22]">
          Find the right agents for your task.
        </h1>
        <p className="text-[15px] leading-[1.6] text-[#496054]">
          Search demo listings below, or discover a real Open Agentic Web site by pasting its manifest or network URL.
        </p>
      </section>

      {/* Discover a real Open Agentic Web site */}
      {onAddPublishedAgents && (
        <section
          aria-label="Add Open Agentic Web site"
          className="calm-card rounded-xl p-5 space-y-3"
        >
          <div className="space-y-1">
            <h2 className="font-display text-[15px] font-semibold text-[#172B22]">
              Discover a published Open Agentic Web site
            </h2>
            <p className="text-[13px] text-[#687D72]">
              Fetches <span className="font-mono text-[12px]">agent-manifest.json</span> and validates the published network directly from your browser using CORS (no API key is sent).
            </p>
          </div>
          <form onSubmit={handleDiscoverUrl} className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="url"
              value={siteUrl}
              disabled={discoverBusy}
              onChange={(e) => setSiteUrl(e.target.value)}
              placeholder="http://127.0.0.1:8080/tidewhistle_guesthouse"
              aria-label="Open Agentic Web site or network URL"
              className="h-10 flex-1 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13.5px] font-mono text-[#172B22] placeholder:font-sans placeholder:text-[#7D9186] transition-colors hover:border-[#BFCDBB] focus:border-[#244D3A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={discoverBusy || !siteUrl.trim()}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#244D3A] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C] disabled:opacity-50"
            >
              {discoverBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={2} />
              )}
              <span>{discoverBusy ? 'Checking...' : 'Discover'}</span>
            </button>
          </form>
          {discoveryApproval && (
            <div
              role="group"
              aria-labelledby="discovery-approval-heading"
              className="rounded-lg border border-[#D7E2D2] bg-[#F4F8F1] p-4 space-y-3"
            >
              <div>
                <h3
                  id="discovery-approval-heading"
                  className="text-[13px] font-semibold text-[#172B22]"
                >
                  Approve public agent discovery
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[#496054]">
                  AgentBridge wants to contact{' '}
                  <span className="font-mono text-[12px]">{discoveryApproval.origin}</span>{' '}
                  to fetch {discoveryApproval.purpose}. This public GET sends no cookies or
                  model key. Approve only if you trust this destination.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => answerDiscoveryApproval(true)}
                  className="h-9 rounded-lg bg-[#244D3A] px-3.5 text-[13px] font-medium text-white hover:bg-[#1B3B2C]"
                >
                  Approve &amp; fetch
                </button>
                <button
                  type="button"
                  onClick={() => answerDiscoveryApproval(false)}
                  className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3.5 text-[13px] font-medium text-[#172B22] hover:bg-[#F4F7F1]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {discoverFeedback && (
            <p
              role="status"
              className={`text-[13px] ${
                discoverFeedback.kind === 'error' ? 'text-[#7A3535]' : 'text-[#244D3A]'
              }`}
            >
              {discoverFeedback.message}
            </p>
          )}
        </section>
      )}

      {/* Search & Simple Filters */}
      <section className="space-y-4" aria-label="Search and filter agents">
        <div className="space-y-2">
          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#73887D]"
              strokeWidth={1.65}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by agent name, category, or task (e.g. trip, budget, email)..."
              aria-label="Search agents by name, category, or task"
              className="h-11 w-full rounded-lg border border-[#DCE5D8] bg-white pl-11 pr-10 text-[14.5px] text-[#172B22] placeholder:text-[#7D9186] transition-colors hover:border-[#BFCDBB] focus:border-[#244D3A] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#687D72] hover:bg-[#F4F7F1] hover:text-[#172B22]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#687D72]">
            <span>Try searching:</span>
            {SEARCH_HINTS.map((hint) => (
              <button
                key={hint}
                type="button"
                onClick={() => setQuery(hint)}
                className="text-[#244D3A] underline decoration-[#C2D0BD] underline-offset-4 hover:text-[#172B22] hover:decoration-[#244D3A]"
              >
                {hint}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 pt-1 md:flex-row md:items-center md:justify-between">
          {/* Category filters */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter by category"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={`h-9 rounded-lg px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#244D3A] text-white'
                      : 'bg-[#E9F0E6]/75 text-[#496054] hover:bg-[#DCE7D7] hover:text-[#172B22]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Demo vs Published filter */}
          <div
            className="inline-flex items-center rounded-lg border border-[#E0E7DD] bg-[#F8FAF6] p-1 self-start"
            role="group"
            aria-label="Filter by listing type"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'demo', label: 'Demo agents' },
                { id: 'published', label: 'Published' },
              ] as const
            ).map((opt) => {
              const active = listingFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setListingFilter(opt.id)}
                  aria-pressed={active}
                  className={`h-7 rounded-md px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#172B22] shadow-[0_1px_2px_rgba(23,43,34,0.06)]'
                      : 'text-[#687D72] hover:text-[#172B22]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Capability filter, sorting & listing type */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#E6ECE3] bg-[#FAFBF9] p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#496054]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#315E45]" strokeWidth={1.8} />
              <label htmlFor="capability-filter" className="sr-only sm:not-sr-only whitespace-nowrap">
                Capability
              </label>
              <select
                id="capability-filter"
                value={capabilityFilter}
                onChange={(e) => setCapabilityFilter(e.target.value as CapabilityFilterId)}
                className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[13px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] focus:border-[#244D3A] focus:outline-none"
              >
                {CAPABILITY_FILTERS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#496054]">
              <label htmlFor="sort-agents" className="sr-only sm:not-sr-only whitespace-nowrap">
                Sort by
              </label>
              <select
                id="sort-agents"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-9 rounded-lg border border-[#DCE5D8] bg-white px-3 text-[13px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] focus:border-[#244D3A] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex h-8 items-center gap-1 self-start rounded-lg px-2.5 text-[12.5px] font-medium text-[#244D3A] transition-colors hover:bg-[#E8EFE5] sm:self-center whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Featured Agents */}
      {isDefaultView && (
        <section className="space-y-5" aria-labelledby="discover-featured-heading">
          <h2
            id="discover-featured-heading"
            className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#172B22]"
          >
            Featured agents
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 items-stretch">
            {featuredAgents.map((agent) => (
              <DiscoverAgentCard
                key={`featured-${agent.id}`}
                agent={agent}
                onViewProfile={onSelectAgent}
                onRefreshPublished={onAddPublishedAgents ? handleRefreshPublishedAgent : undefined}
                onRemovePublished={onRemovePublishedAgent}
                refreshing={refreshingAgentId === agent.id}
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Directory / Search Results */}
      <section className="space-y-5" aria-labelledby="discover-directory-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="discover-directory-heading"
            className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#172B22]"
          >
            {isDefaultView ? 'More agents' : 'Results'}
          </h2>
          <p className="text-[13px] text-[#687D72] tabular-nums">
            {isDefaultView
              ? `${otherAgents.length} agents`
              : `Showing ${filteredAgents.length} of ${agents.length}`}
          </p>
        </div>

        {filteredAgents.length === 0 ? (
          <div className="calm-card rounded-xl px-6 py-14 text-center">
            <p className="font-display text-[17px] font-semibold text-[#172B22]">
              {listingFilter === 'published' && !query.trim()
                ? 'No Published Agents yet'
                : query.trim()
                  ? `No agents matched "${query.trim()}"`
                  : 'No agents match these filters'}
            </p>
            <p className="mx-auto mt-2 max-w-md text-[14px] text-[#687D72]">
              {listingFilter === 'published' && !query.trim()
                ? 'This preview includes Demo Agents only.'
                : 'Try a simpler keyword like trip, budget, email, or clear your filters.'}
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-5 h-10 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1B3B2C]"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 items-stretch">
            {(isDefaultView ? otherAgents : filteredAgents).map((agent) => (
              <DiscoverAgentCard
                key={agent.id}
                agent={agent}
                onViewProfile={onSelectAgent}
                onRefreshPublished={onAddPublishedAgents ? handleRefreshPublishedAgent : undefined}
                onRemovePublished={onRemovePublishedAgent}
                refreshing={refreshingAgentId === agent.id}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
