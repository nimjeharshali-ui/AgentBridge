import {
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Landmark,
  Minus,
  Plus,
  RotateCcw,
  TrainFront,
} from 'lucide-react';
import { useState, type PointerEvent } from 'react';
import type {
  MapProviderId,
  TripMapMarker,
  TripMapRoute,
  TripMarkerKind,
} from '../utils/tripPlanBuilder';

/**
 * Provider-ready contract for future integration with Google Maps,
 * Mapbox, or an OpenStreetMap-based renderer.
 * When `provider` is omitted or set to `'sample'`, the calm local
 * sample vector map renders with clearly labeled demo stops.
 */
export interface TripInteractiveMapProps {
  destination: string;
  markers: TripMapMarker[];
  routes: TripMapRoute[];
  dayCount: number;
  provider?: MapProviderId;
}

const VIEW_W = 1000;
const VIEW_H = 560;
const MIN_ZOOM = 1;
const MAX_ZOOM = 2.4;

function kindMeta(kind: TripMarkerKind): { label: string; badgeBg: string; icon: typeof BedDouble } {
  if (kind === 'hotel') {
    return { label: 'Sample accommodation', badgeBg: '#244D3A', icon: BedDouble };
  }
  if (kind === 'transit') {
    return { label: 'Sample transit hub', badgeBg: '#496054', icon: TrainFront };
  }
  return { label: 'Sample sightseeing', badgeBg: '#315E45', icon: Landmark };
}

function buildRoutePath(a: TripMapMarker, b: TripMapMarker): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const cx = mx - dy * 0.14;
  const cy = my + dx * 0.14;
  return `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
}

export function TripInteractiveMap({
  destination,
  markers,
  routes,
  dayCount,
  provider = 'sample',
}: TripInteractiveMapProps) {
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(
    markers.find((m) => m.kind === 'hotel')?.id ?? markers[0]?.id ?? null
  );
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const visibleMarkers =
    dayFilter === 'all'
      ? markers
      : markers.filter((m) => m.day === dayFilter || m.kind === 'hotel');
  const visibleIds = new Set(visibleMarkers.map((m) => m.id));
  const visibleRoutes = routes.filter(
    (r) =>
      visibleIds.has(r.fromMarkerId) &&
      visibleIds.has(r.toMarkerId) &&
      (dayFilter === 'all' || r.day === dayFilter)
  );

  const selectedMarker =
    markers.find((m) => m.id === selectedMarkerId) ?? visibleMarkers[0] ?? null;
  const selectedMeta = selectedMarker ? kindMeta(selectedMarker.kind) : null;
  const SelectedIcon = selectedMeta?.icon ?? Landmark;

  const dayTabs = Array.from(
    { length: Math.min(Math.max(dayCount, 1), 4) },
    (_, idx) => idx + 1
  );

  const clampPan = (x: number, y: number, currentZoom: number) => {
    const maxOffsetX = (VIEW_W * (currentZoom - 1)) / 2;
    const maxOffsetY = (VIEW_H * (currentZoom - 1)) / 2;
    return {
      x: Math.max(-maxOffsetX - 60, Math.min(maxOffsetX + 60, x)),
      y: Math.max(-maxOffsetY - 40, Math.min(maxOffsetY + 40, y)),
    };
  };

  const handleZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prev + delta).toFixed(2))));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handlePanBy = (dx: number, dy: number) => {
    setPan((prev) => clampPan(prev.x + dx, prev.y + dy, zoom));
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart({ x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y });
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = VIEW_W / Math.max(1, rect.width);
    const scaleY = VIEW_H / Math.max(1, rect.height);
    const dx = (e.clientX - dragStart.x) * scaleX;
    const dy = (e.clientY - dragStart.y) * scaleY;
    setPan(clampPan(dragStart.panX + dx, dragStart.panY + dy, zoom));
  };

  const handlePointerUp = () => {
    setDragStart(null);
  };

  return (
    <div className="space-y-4">
      {/* Filter bar + honest sample label */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter map stops by day"
        >
          <button
            type="button"
            role="tab"
            aria-selected={dayFilter === 'all'}
            onClick={() => setDayFilter('all')}
            className={`h-8 rounded-lg border px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              dayFilter === 'all'
                ? 'border-[#244D3A] bg-[#244D3A] text-white'
                : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6] hover:text-[#172B22]'
            }`}
          >
            All stops
          </button>
          {dayTabs.map((day) => (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={dayFilter === day}
              onClick={() => setDayFilter(day)}
              className={`h-8 rounded-lg border px-3 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                dayFilter === day
                  ? 'border-[#244D3A] bg-[#244D3A] text-white'
                  : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6] hover:text-[#172B22]'
              }`}
            >
              Day {day}
            </button>
          ))}
        </div>

        <p className="text-[12.5px] text-[#687D72]">
          {provider === 'sample'
            ? 'Sample map · Not real-time navigation'
            : `Map provider: ${provider}`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        {/* Interactive Map Canvas */}
        <div className="lg:col-span-8">
          <div
            className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#D4DFD0] bg-[#E8EFE5] select-none touch-none"
            style={{ cursor: dragStart ? 'grabbing' : 'grab' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="region"
            aria-label={`Interactive sample map of ${destination}`}
          >
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className="h-full w-full"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g
                transform={`translate(${VIEW_W / 2 + pan.x}, ${VIEW_H / 2 + pan.y}) scale(${zoom}) translate(${-VIEW_W / 2}, ${-VIEW_H / 2})`}
                style={{ transition: dragStart ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              >
                {/* Base terrain canvas */}
                <rect x="-200" y="-200" width="1400" height="960" fill="#EFF4EC" />

                {/* Subtle urban street grid */}
                <g stroke="#DFE8DC" strokeWidth="1.2">
                  {[120, 220, 320, 420, 520, 620, 720, 820, 920].map((x) => (
                    <line key={`vx-${x}`} x1={x} y1="-80" x2={x - 36} y2="660" />
                  ))}
                  {[80, 160, 240, 320, 400, 480].map((y) => (
                    <line key={`hy-${y}`} x1="-100" y1={y} x2="1100" y2={y + 24} />
                  ))}
                </g>

                {/* Soft park patches */}
                <path
                  d="M 310 100 C 350 75 435 88 450 140 C 462 182 395 215 340 198 C 292 182 280 122 310 100 Z"
                  fill="#DCE7D7"
                />
                <path
                  d="M 620 145 C 668 130 742 146 756 196 C 768 238 712 268 656 250 C 608 234 590 162 620 145 Z"
                  fill="#DCE7D7"
                />

                {/* Calm river / coastal band */}
                <path
                  d="M -120 435 C 90 400 230 465 420 442 C 610 418 760 368 1120 410 L 1120 680 L -120 680 Z"
                  fill="#D6E4DD"
                />
                <path
                  d="M -120 435 C 90 400 230 465 420 442 C 610 418 760 368 1120 410"
                  stroke="#B8CCC2"
                  strokeWidth="2"
                  fill="none"
                />

                {/* Main connecting avenues */}
                <path
                  d="M 80 265 Q 410 295 790 215"
                  stroke="#FFFFFF"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.7"
                />
                <path
                  d="M 380 80 Q 430 265 480 430"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.65"
                />

                {/* Sample neighborhood labels */}
                <g fill="#73887D" fontSize="13" fontFamily="DM Sans, sans-serif" opacity="0.85">
                  <text x="115" y="495">Sample waterfront / river</text>
                  <text x="645" y="138">Upper quarter</text>
                  <text x="108" y="218">Gateway district</text>
                </g>

                {/* Connecting route paths between stops */}
                {visibleRoutes.map((route) => {
                  const from = markers.find((m) => m.id === route.fromMarkerId);
                  const to = markers.find((m) => m.id === route.toMarkerId);
                  if (!from || !to) return null;
                  const touchesSelected =
                    selectedMarkerId === from.id || selectedMarkerId === to.id;
                  return (
                    <path
                      key={route.id}
                      d={buildRoutePath(from, to)}
                      fill="none"
                      stroke={touchesSelected ? '#244D3A' : '#738E78'}
                      strokeWidth={touchesSelected ? 3.2 : 2}
                      strokeDasharray={route.modeLabel === 'Walkable route' ? '6 6' : 'none'}
                      strokeLinecap="round"
                      opacity={touchesSelected ? 0.95 : 0.65}
                    />
                  );
                })}

                {/* Interactive markers */}
                {visibleMarkers.map((marker) => {
                  const isSelected = selectedMarker?.id === marker.id;
                  const meta = kindMeta(marker.kind);
                  return (
                    <g
                      key={marker.id}
                      transform={`translate(${marker.x}, ${marker.y})`}
                      className="cursor-pointer"
                      onClick={() => setSelectedMarkerId(marker.id)}
                      role="button"
                      tabIndex={0}
                      aria-label={`${marker.name}, ${meta.label}, Day ${marker.day}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedMarkerId(marker.id);
                        }
                      }}
                    >
                      {isSelected && (
                        <circle
                          r="24"
                          fill="#244D3A"
                          fillOpacity="0.14"
                          stroke="#244D3A"
                          strokeWidth="1.5"
                          strokeOpacity="0.45"
                        />
                      )}
                      <circle
                        r={isSelected ? 17 : 14}
                        fill={isSelected ? '#244D3A' : meta.badgeBg}
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                      />
                      <text
                        y="4.5"
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={isSelected ? '13' : '12'}
                        fontWeight="600"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {marker.order}
                      </text>

                      {/* Quiet marker label pill-free text with subtle halo */}
                      <text
                        y={isSelected ? 34 : 30}
                        textAnchor="middle"
                        fill="#172B22"
                        fontSize="12.5"
                        fontWeight={isSelected ? '700' : '600'}
                        fontFamily="DM Sans, sans-serif"
                        stroke="#EFF4EC"
                        strokeWidth="4"
                        paintOrder="stroke"
                      >
                        {marker.name.length > 22
                          ? `${marker.name.slice(0, 20)}…`
                          : marker.name}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Destination caption top-left */}
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg border border-[#D4DFD0] bg-white/95 px-3 py-1.5 text-[12px] font-medium text-[#172B22] shadow-sm">
              <Compass className="h-3.5 w-3.5 text-[#244D3A]" strokeWidth={1.85} />
              <span>{destination}</span>
              <span className="text-[#687D72] font-normal">· Sample layout</span>
            </div>

            {/* Map zoom & navigation controls bottom-right */}
            <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
              {/* Directional pan cluster */}
              <div className="hidden sm:grid grid-cols-3 gap-0.5 rounded-lg border border-[#D4DFD0] bg-white/95 p-1 shadow-sm">
                <span />
                <button
                  type="button"
                  onClick={() => handlePanBy(0, 55)}
                  aria-label="Pan map up"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#496054] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => handlePanBy(55, 0)}
                  aria-label="Pan map left"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#496054] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset map view"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#496054] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handlePanBy(-55, 0)}
                  aria-label="Pan map right"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#496054] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <span />
                <button
                  type="button"
                  onClick={() => handlePanBy(0, -55)}
                  aria-label="Pan map down"
                  className="flex h-6 w-6 items-center justify-center rounded text-[#496054] hover:bg-[#E8EFE5] hover:text-[#172B22]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <span />
              </div>

              {/* Zoom controls */}
              <div className="flex flex-col rounded-lg border border-[#D4DFD0] bg-white/95 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleZoom(0.25)}
                  disabled={zoom >= MAX_ZOOM}
                  aria-label="Zoom in"
                  className="flex h-8 w-8 items-center justify-center text-[#172B22] hover:bg-[#E8EFE5] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <div className="h-px bg-[#E3EAE0]" />
                <button
                  type="button"
                  onClick={() => handleZoom(-0.25)}
                  disabled={zoom <= MIN_ZOOM}
                  aria-label="Zoom out"
                  className="flex h-8 w-8 items-center justify-center text-[#172B22] hover:bg-[#E8EFE5] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Quiet legend bottom-left */}
            <div className="pointer-events-none absolute bottom-3 left-3 hidden sm:flex items-center gap-3 rounded-lg border border-[#D4DFD0] bg-white/95 px-3 py-1.5 text-[11.5px] text-[#496054] shadow-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#244D3A]" />
                Stay
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#315E45]" />
                Sightseeing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#496054]" />
                Transit
              </span>
            </div>
          </div>
        </div>

        {/* Selected Marker Details Panel */}
        <div className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-[#DCE5D8] bg-[#FAFBF9] p-5">
          {selectedMarker && selectedMeta ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8EFE5] text-[#244D3A] border border-[#D4DFD0]">
                  <SelectedIcon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-[#687D72]">
                    Stop {selectedMarker.order}
                    <span aria-hidden="true"> · </span>
                    Day {selectedMarker.day}
                  </p>
                  <h4 className="font-display text-[16px] font-semibold leading-snug text-[#172B22]">
                    {selectedMarker.name}
                  </h4>
                </div>
              </div>

              <div className="space-y-2 text-[13.5px] leading-[1.6] text-[#496054]">
                <p>{selectedMarker.summary}</p>
                <p className="text-[12.5px] text-[#687D72]">
                  {selectedMeta.label}
                  <span aria-hidden="true"> · </span>
                  {selectedMarker.area}
                </p>
                <p className="border-t border-[#E6ECE3] pt-3 text-[12.5px] text-[#687D72]">
                  {selectedMarker.note}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-[13.5px] text-[#687D72]">
              Click any marker on the map to view sample location details.
            </p>
          )}

          {/* Stop list quick selector */}
          <div className="mt-5 border-t border-[#E6ECE3] pt-4 space-y-1.5">
            <p className="text-[11.5px] font-medium text-[#687D72]">
              Sample stops ({visibleMarkers.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {visibleMarkers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMarkerId(m.id)}
                  className={`rounded-md border px-2 py-1 text-[11.5px] font-medium tabular-nums transition-colors ${
                    selectedMarker?.id === m.id
                      ? 'border-[#244D3A] bg-[#244D3A] text-white'
                      : 'border-[#DCE5D8] bg-white text-[#496054] hover:border-[#A9BDA6]'
                  }`}
                >
                  {m.order}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[12px] leading-relaxed text-[#687D72]">
        Map note: Showing sample locations and illustrative route lines because no live map provider (Google Maps, Mapbox, or OpenStreetMap) is connected. Distances, traffic, and live navigation are not calculated.
      </p>
    </div>
  );
}
