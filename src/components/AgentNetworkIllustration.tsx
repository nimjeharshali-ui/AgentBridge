import { BedDouble, Feather, Plane, ShieldCheck, TrainFront, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { AgentBridgeLogo } from './Sidebar';

interface NetworkNode {
  id: string;
  label: string;
  shortLabel: string;
  role: string;
  handoff: string;
  icon: typeof Plane;
  xPct: number;
  yPct: number;
  svgX: number;
  svgY: number;
  delayMs: number;
}

const CENTER = { x: 300, y: 214 };

// Evenly balanced radial constellation around the central AgentBridge hub
const NODES: NetworkNode[] = [
  {
    id: 'travel',
    label: 'Travel Agent',
    shortLabel: 'Travel',
    role: 'Itineraries',
    handoff: 'Drafts your daily plan and shares dates with approved agents.',
    icon: Plane,
    xPct: 20,
    yPct: 19,
    svgX: 120,
    svgY: 87,
    delayMs: 260,
  },
  {
    id: 'hotel',
    label: 'Hotel Agent',
    shortLabel: 'Hotel',
    role: 'Stays',
    handoff: 'Suggests matching neighborhoods and stays after you approve access.',
    icon: BedDouble,
    xPct: 80,
    yPct: 21,
    svgX: 480,
    svgY: 97,
    delayMs: 380,
  },
  {
    id: 'transport',
    label: 'Transport Agent',
    shortLabel: 'Transport',
    role: 'Routes',
    handoff: 'Compares trains, flights, and transit to fit your schedule.',
    icon: TrainFront,
    xPct: 83,
    yPct: 68,
    svgX: 498,
    svgY: 313,
    delayMs: 500,
  },
  {
    id: 'budget',
    label: 'Budget Agent',
    shortLabel: 'Budget',
    role: 'Costs',
    handoff: 'Checks total estimated spending across stays and transport.',
    icon: Wallet,
    xPct: 18,
    yPct: 68,
    svgX: 108,
    svgY: 313,
    delayMs: 620,
  },
  {
    id: 'writing',
    label: 'Writing Agent',
    shortLabel: 'Writing',
    role: 'Summaries',
    handoff: 'Turns approved outputs into one clear, readable summary.',
    icon: Feather,
    xPct: 50,
    yPct: 80,
    svgX: 300,
    svgY: 368,
    delayMs: 740,
  },
];

function curveFromCenter(tx: number, ty: number): string {
  const mx = (CENTER.x + tx) / 2;
  const my = (CENTER.y + ty) / 2;
  const dx = tx - CENTER.x;
  const dy = ty - CENTER.y;
  const cx = mx - dy * 0.12;
  const cy = my + dx * 0.12;
  return `M ${CENTER.x} ${CENTER.y} Q ${cx} ${cy} ${tx} ${ty}`;
}

function peerCurve(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  return `M ${x1} ${y1} Q ${mx - dy * 0.08} ${my + dx * 0.08} ${x2} ${y2}`;
}

export function AgentNetworkIllustration() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [autoIndex, setAutoIndex] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (isPaused || selectedId !== null || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setAutoIndex((prev) => (prev + 1) % NODES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPaused, selectedId, prefersReducedMotion]);

  const activeId =
    selectedId ?? (prefersReducedMotion ? null : NODES[autoIndex]?.id ?? null);
  const activeNode = NODES.find((node) => node.id === activeId) ?? null;

  return (
    <div
      className="relative mx-auto w-full max-w-[590px] select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="Interactive illustration showing AgentBridge in the center connected to Travel, Hotel, Transport, Budget, and Writing agents"
    >
      <div className="relative overflow-hidden rounded-[24px] border border-[#DCE5D8] bg-[#E8EFE5] shadow-[0_24px_60px_-28px_rgba(36,77,58,0.22)]">
        {/* Network Canvas */}
        <div className="relative aspect-[600/460] w-full">
          <svg
            viewBox="0 0 600 460"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {/* Soft organic background shape */}
            <path
              d="M44 214C30 116 112 28 228 36C312 42 346 92 422 88C512 84 570 150 556 244C542 336 468 412 356 418C236 424 60 322 44 214Z"
              fill="#F4F7F1"
              fillOpacity="0.72"
            />

            {/* Subtle concentric alignment rings */}
            <circle
              cx={CENTER.x}
              cy={CENTER.y}
              r="156"
              stroke="#C9D7C5"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <circle
              cx={CENTER.x}
              cy={CENTER.y}
              r="98"
              stroke="#D5E0D1"
              strokeWidth="1"
            />

            {/* Gentle peer relationship arcs */}
            <path
              d={peerCurve(120, 87, 480, 97)}
              stroke="#CBD8C7"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <path
              d={peerCurve(480, 97, 498, 313)}
              stroke="#CBD8C7"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <path
              d={peerCurve(120, 87, 108, 313)}
              stroke="#CBD8C7"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <path
              d={peerCurve(108, 313, 300, 368)}
              stroke="#CBD8C7"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <path
              d={peerCurve(498, 313, 300, 368)}
              stroke="#CBD8C7"
              strokeWidth="1"
              strokeDasharray="3 6"
            />

            {/* Animated primary connection lines from AgentBridge hub */}
            {NODES.map((node, index) => {
              const isHighlighted = activeId === node.id;
              const isDimmed = activeId !== null && !isHighlighted;
              const pathD = curveFromCenter(node.svgX, node.svgY);
              return (
                <g key={node.id}>
                  <path
                    d={pathD}
                    pathLength="1"
                    stroke={isHighlighted ? '#244D3A' : '#8BA388'}
                    strokeWidth={isHighlighted ? '2.25' : '1.5'}
                    strokeLinecap="round"
                    strokeOpacity={isDimmed ? 0.35 : 1}
                    className="ab-network-line"
                    style={
                      {
                        '--ab-delay': `${180 + index * 110}ms`,
                        transition: 'stroke 200ms ease, stroke-width 200ms ease, stroke-opacity 200ms ease',
                      } as CSSProperties
                    }
                  />
                  {/* Calm animated flow accent showing direction of permissioned handoff */}
                  <path
                    d={pathD}
                    stroke="#244D3A"
                    strokeWidth={isHighlighted ? '2.25' : '1.3'}
                    strokeLinecap="round"
                    strokeOpacity={isHighlighted ? 0.9 : isDimmed ? 0.08 : 0.38}
                    className="ab-network-flow"
                    style={{
                      animationDelay: `${index * 0.5}s`,
                      transition: 'stroke-opacity 200ms ease',
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* Center AgentBridge Hub */}
          <div
            className="ab-hub-enter absolute left-1/2 top-[46.5%] z-20"
            style={{ transform: 'translate3d(-50%, -50%, 0)' }}
          >
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#CBD8C7] bg-white px-5 py-4 shadow-[0_14px_34px_-12px_rgba(36,77,58,0.2)]">
              <AgentBridgeLogo />
              <div className="text-center">
                <p className="font-display text-[13.5px] font-semibold leading-tight text-[#172B22] whitespace-nowrap">
                  AgentBridge
                </p>
                <p className="mt-0.5 text-[11px] text-[#687D72] whitespace-nowrap">
                  Permission hub
                </p>
              </div>
            </div>
          </div>

          {/* 5 Connected Independent Agent Nodes */}
          {NODES.map((node) => {
            const Icon = node.icon;
            const isActive = activeId === node.id;
            const isDimmed = activeId !== null && !isActive;

            return (
              <div
                key={node.id}
                className="ab-node-enter absolute z-10"
                style={
                  {
                    left: `${node.xPct}%`,
                    top: `${node.yPct}%`,
                    transform: 'translate3d(-50%, -50%, 0)',
                    '--ab-delay': `${node.delayMs}ms`,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  onMouseEnter={() => setSelectedId(node.id)}
                  onMouseLeave={() => setSelectedId(null)}
                  onFocus={() => setSelectedId(node.id)}
                  onBlur={() => setSelectedId(null)}
                  onClick={() => setSelectedId((prev) => (prev === node.id ? null : node.id))}
                  aria-pressed={isActive}
                  className={`group flex items-center gap-2 rounded-xl border bg-white px-2.5 py-2 sm:gap-2.5 sm:px-3 sm:py-2 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 whitespace-nowrap ${
                    isActive
                      ? 'border-[#244D3A] shadow-[0_12px_26px_-10px_rgba(36,77,58,0.26)] -translate-y-0.5'
                      : isDimmed
                        ? 'border-[#DCE5D8] opacity-70 shadow-[0_4px_12px_-6px_rgba(23,43,34,0.08)]'
                        : 'border-[#DCE5D8] shadow-[0_6px_18px_-8px_rgba(23,43,34,0.12)] hover:border-[#A9BDA6] hover:-translate-y-0.5'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[#244D3A]/20 bg-[#244D3A] text-white'
                        : 'border-[#E2E9DE] bg-[#F1F5EE] text-[#244D3A] group-hover:bg-[#E8EFE5]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.7} />
                  </span>
                  <span className="pr-0.5 sm:pr-1">
                    <span className="hidden sm:block font-display text-[12px] font-semibold leading-tight text-[#172B22]">
                      {node.label}
                    </span>
                    <span className="sm:hidden block font-display text-[11px] font-semibold leading-tight text-[#172B22]">
                      {node.shortLabel}
                    </span>
                    <span className="hidden sm:block mt-0.5 text-[10.5px] leading-tight text-[#687D72]">
                      {node.role}
                    </span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Quiet grounded caption bar explaining the selected connection */}
        <div className="flex min-h-[56px] sm:min-h-[60px] items-center gap-2.5 border-t border-[#D4DFD0] bg-white px-4 py-3 text-[12.5px] leading-snug text-[#496054] sm:px-5">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[#244D3A]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {activeNode ? (
            <p className="min-w-0 truncate sm:whitespace-normal">
              <span className="font-semibold text-[#172B22]">{activeNode.label}:</span>{' '}
              {activeNode.handoff}{' '}
              <span className="text-[#687D72]">(Illustrative preview)</span>
            </p>
          ) : (
            <p className="min-w-0">
              Select or hover any agent to preview how it connects through AgentBridge.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
