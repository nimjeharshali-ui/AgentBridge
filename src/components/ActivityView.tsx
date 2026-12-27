import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  Compass,
  Download,
  PlusCircle,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActivityEvent, ActivityStatus, NavPage } from '../types/agentBridge';

interface ActivityViewProps {
  activities: ActivityEvent[];
  onNavigate: (page: NavPage) => void;
}

const EVENT_FILTER_OPTIONS = [
  'All events',
  'Task created',
  'Agent discovered',
  'Connection requested',
  'Permission approved',
  'Permission rejected',
  'Request sent',
  'Response received',
  'Task completed',
  'Communication failed',
] as const;

type EventFilter = (typeof EVENT_FILTER_OPTIONS)[number];

function matchesEventFilter(item: ActivityEvent, filter: EventFilter): boolean {
  if (filter === 'All events') return true;
  if (item.type === filter) return true;
  // Support any legacy entries smoothly.
  if (filter === 'Permission approved' && item.type === 'Permission' && item.status === 'Approved') {
    return true;
  }
  if (
    filter === 'Permission rejected' &&
    item.type === 'Permission' &&
    (item.status === 'Rejected' || item.status === 'Removed')
  ) {
    return true;
  }
  if (filter === 'Task completed' && item.type === 'Task' && item.status === 'Completed') {
    return true;
  }
  return false;
}

function StatusDisplay({ status }: { status: ActivityStatus }) {
  if (status === 'Completed' || status === 'Approved' || status === 'Connected' || status === 'Received') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#244D3A] whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {status}
      </span>
    );
  }
  if (status === 'Failed' || status === 'Rejected' || status === 'Revoked' || status === 'Removed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B3A3A] whitespace-nowrap">
        {status === 'Failed' ? (
          <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        ) : (
          <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        )}
        {status}
      </span>
    );
  }
  if (status === 'Cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#687D72] whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {status}
      </span>
    );
  }
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#315E45] whitespace-nowrap">
        <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#496054] whitespace-nowrap">
      {status === 'Sent' ? (
        <Send className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
      ) : (
        <Compass className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
      )}
      {status}
    </span>
  );
}

function TimelineNodeIcon({ event }: { event: ActivityEvent }) {
  if (event.status === 'Failed') {
    return <AlertCircle className="h-3.5 w-3.5 text-[#6B3A3A]" strokeWidth={1.85} />;
  }
  if (event.status === 'Cancelled') {
    return <XCircle className="h-3.5 w-3.5 text-[#687D72]" strokeWidth={1.85} />;
  }
  if (event.status === 'Rejected' || event.status === 'Revoked' || event.status === 'Removed') {
    return <XCircle className="h-3.5 w-3.5 text-[#6B3A3A]" strokeWidth={1.85} />;
  }
  if (event.type === 'Task created') {
    return <PlusCircle className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={1.75} />;
  }
  if (
    event.type === 'Permission approved' ||
    event.type === 'Connection requested' ||
    event.type === 'Permission'
  ) {
    return <ShieldCheck className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={1.75} />;
  }
  if (event.type === 'Request sent') {
    return <Send className="h-3.5 w-3.5 text-[#315E45]" strokeWidth={1.75} />;
  }
  if (event.type === 'Agent discovered') {
    return <Compass className="h-3.5 w-3.5 text-[#496054]" strokeWidth={1.75} />;
  }
  return <CheckCircle2 className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={1.85} />;
}

export function ActivityView({ activities, onNavigate }: ActivityViewProps) {
  const [dateFilter, setDateFilter] = useState<string>('All dates');
  const [agentFilter, setAgentFilter] = useState<string>('All agents');
  const [eventFilter, setEventFilter] = useState<EventFilter>('All events');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const dateOptions = useMemo(() => {
    const unique = Array.from(new Set(activities.map((a) => a.dateGroup)));
    return ['All dates', ...unique];
  }, [activities]);

  const agentOptions = useMemo(() => {
    const set = new Set<string>();
    activities.forEach((a) => a.agents.forEach((name) => set.add(name)));
    return ['All agents', ...Array.from(set).sort()];
  }, [activities]);

  const filtered = useMemo(() => {
    return activities.filter((item) => {
      const okDate = dateFilter === 'All dates' || item.dateGroup === dateFilter;
      const okAgent =
        agentFilter === 'All agents' || item.agents.includes(agentFilter);
      const okEvent = matchesEventFilter(item, eventFilter);
      return okDate && okAgent && okEvent;
    });
  }, [activities, dateFilter, agentFilter, eventFilter]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: ActivityEvent[] }[] = [];
    filtered.forEach((item) => {
      const last = groups[groups.length - 1];
      if (last && last.date === item.dateGroup) {
        last.items.push(item);
      } else {
        groups.push({ date: item.dateGroup, items: [item] });
      }
    });
    return groups;
  }, [filtered]);

  const hasActiveFilters =
    dateFilter !== 'All dates' ||
    agentFilter !== 'All agents' ||
    eventFilter !== 'All events';

  const clearFilters = () => {
    setDateFilter('All dates');
    setAgentFilter('All agents');
    setEventFilter('All events');
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Time', 'Event', 'Agents', 'Status', 'Details', 'Error Help'];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filtered.map((a) =>
      [
        a.dateGroup,
        a.timestamp,
        a.title,
        a.agents.join('; '),
        a.status,
        a.details,
        a.errorHelp ?? '',
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'agentbridge-activity.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-10 pb-16">
      {/* Header */}
      <section className="flex flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[580px]">
          <h1 className="font-display text-[30px] sm:text-[34px] font-semibold tracking-[-0.025em] text-[#172B22]">
            Activity
          </h1>
          <p className="mt-2.5 text-[15px] leading-[1.6] text-[#496054]">
            Chronological timeline of task creation, agent discovery, permission requests, approvals, and results.
          </p>
        </div>

        {activities.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCE5D8] bg-white px-4 text-[13.5px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#FAFBF9] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-[#52695D]" strokeWidth={1.75} />
            Export CSV
          </button>
        )}
      </section>

      {activities.length === 0 ? (
        /* Honest Empty State */
        <section className="calm-card rounded-xl px-6 py-16 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]">
            <Clock3 className="h-5 w-5" strokeWidth={1.65} />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-[19px] font-semibold text-[#172B22]">
              No activity recorded yet
            </h2>
            <p className="mx-auto max-w-md text-[14px] text-[#687D72]">
              Events appear here once you create a task, explore an agent, review permissions, or receive results.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#244D3A] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#315E45] whitespace-nowrap"
            >
              Start a task
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-8">
          {/* Simple filters: Date, Agent, Event Type */}
          <section
            aria-label="Filter activity"
            className="calm-card rounded-xl p-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 flex-1">
              <div>
                <label
                  htmlFor="activity-filter-date"
                  className="block text-[12px] font-medium text-[#687D72]"
                >
                  Date
                </label>
                <select
                  id="activity-filter-date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {dateOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="activity-filter-agent"
                  className="block text-[12px] font-medium text-[#687D72]"
                >
                  Agent
                </label>
                <select
                  id="activity-filter-agent"
                  value={agentFilter}
                  onChange={(e) => setAgentFilter(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {agentOptions.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="activity-filter-event"
                  className="block text-[12px] font-medium text-[#687D72]"
                >
                  Event type
                </label>
                <select
                  id="activity-filter-event"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value as EventFilter)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#DCE5D8] bg-[#FAFBF9] px-3 text-[13.5px] text-[#172B22] focus:border-[#244D3A] focus:bg-white focus:outline-none"
                >
                  {EVENT_FILTER_OPTIONS.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-10 rounded-lg px-4 text-[13px] font-medium text-[#244D3A] transition-colors hover:bg-[#E8EFE5] whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                Clear filters
              </button>
            )}
          </section>

          {/* Count summary */}
          <p className="text-[13px] text-[#687D72] tabular-nums">
            Showing {filtered.length} of {activities.length}{' '}
            {activities.length === 1 ? 'event' : 'events'} (newest first)
          </p>

          {/* Chronological Timeline */}
          {filtered.length === 0 ? (
            <div className="calm-card rounded-xl px-6 py-12 text-center space-y-3">
              <p className="font-display text-[16px] font-semibold text-[#172B22]">
                No events match your filters
              </p>
              <p className="text-[14px] text-[#687D72]">
                Try resetting the date, agent, or event type filter.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-2 h-9 rounded-lg bg-[#244D3A] px-4 text-[13px] font-medium text-white hover:bg-[#315E45]"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {groupedByDate.map((group) => (
                <section key={group.date} className="space-y-4">
                  <h2 className="font-display text-[14px] font-semibold text-[#496054]">
                    {group.date}
                  </h2>

                  <ol className="relative space-y-3 pl-7">
                    {/* Vertical timeline spine */}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-4 left-[11px] top-4 w-px bg-[#D8E2D5]"
                    />

                    {group.items.map((event) => {
                      const isOpen = expandedId === event.id;
                      const isError = event.status === 'Failed';

                      return (
                        <li key={event.id} className="relative">
                          {/* Timeline icon dot */}
                          <span
                            aria-hidden="true"
                            className={`absolute -left-7 top-5 flex h-6 w-6 items-center justify-center rounded-full border bg-white ${
                              isError ? 'border-[#D8BDBD]' : 'border-[#CFDACA]'
                            }`}
                          >
                            <TimelineNodeIcon event={event} />
                          </span>

                          <article
                            className={`calm-card overflow-hidden rounded-xl ${
                              isError ? 'border-[#E0C8C8]' : ''
                            }`}
                          >
                            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                              <div className="min-w-0 flex-1">
                                <p className="font-display text-[15px] font-semibold text-[#172B22]">
                                  {event.title}
                                </p>
                                <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#496054]">
                                  {event.description}
                                </p>
                                <p className="mt-1.5 text-[12.5px] text-[#687D72]">
                                  Agent: {event.agents.join(', ')}
                                  {event.isDemo ? ' · Demo event' : ''}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5">
                                <div className="flex flex-col sm:items-end gap-0.5">
                                  <StatusDisplay status={event.status} />
                                  <span className="text-[12px] text-[#687D72] tabular-nums whitespace-nowrap">
                                    {event.timestamp}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setExpandedId(isOpen ? null : event.id)}
                                  aria-expanded={isOpen}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E0E7DD] bg-white px-3 text-[12.5px] font-medium text-[#172B22] transition-colors hover:border-[#A9BDA6] hover:bg-[#F4F7F1] whitespace-nowrap"
                                >
                                  <span>{isOpen ? 'Hide details' : 'View details'}</span>
                                  {isOpen ? (
                                    <ChevronUp className="h-3.5 w-3.5 text-[#52695D]" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5 text-[#52695D]" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isOpen && (
                              <div className="border-t border-[#EFF3ED] bg-[#FAFBF9] px-5 py-4 space-y-2.5">
                                <p className="text-[13.5px] leading-relaxed text-[#2F453B]">
                                  {event.details}
                                </p>
                                {event.errorHelp && (
                                  <div className="rounded-lg border border-[#E6D5D5] bg-[#FBF6F6] px-4 py-3 text-[13px] leading-relaxed text-[#5E3333]">
                                    <strong className="font-medium">What you can do: </strong>
                                    {event.errorHelp}
                                  </div>
                                )}
                              </div>
                            )}
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
