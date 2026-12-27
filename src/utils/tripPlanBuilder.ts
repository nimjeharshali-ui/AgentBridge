import { jsPDF } from 'jspdf';
import type { UserTask } from '../types/agentBridge';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatCurrencyAscii,
  getCurrencyOption,
  type CurrencyCode,
} from './currencies';
import {
  DEMO_BUDGET_TIERS,
  extractDestinationHint,
  formatShortDate,
  getTripDuration,
} from './travelDetect';

export type MapProviderId = 'sample' | 'google-maps' | 'mapbox' | 'openstreetmap';

export type TripMarkerKind = 'hotel' | 'sightseeing' | 'transit';

export interface TripMapMarker {
  id: string;
  order: number;
  day: number;
  name: string;
  kind: TripMarkerKind;
  area: string;
  summary: string;
  note: string;
  // Normalized coordinates (0..1000 x 0..560) for sample vector canvas
  x: number;
  y: number;
  // Optional placeholder lat/lng fields for Google Maps / Mapbox / OpenStreetMap providers
  coordinates?: { lat: number; lng: number } | null;
}

export interface TripMapRoute {
  id: string;
  day: number;
  fromMarkerId: string;
  toMarkerId: string;
  modeLabel: string;
}

export interface TripDayPlan {
  dayNumber: number;
  dateLabel: string;
  title: string;
  morning: string;
  afternoon: string;
  evening: string;
  sightseeing: string[];
  travelBetween: string;
  accommodation: string;
}

export interface BudgetCategoryRow {
  id: string;
  label: string;
  totalUsd: number;
  perPersonUsd: number;
  sharePct: number;
  note: string;
  color: string;
}

export interface AgentContributionItem {
  agentId: string;
  agentName: string;
  role: string;
  included: boolean;
  summary: string;
  detail: string;
}

export interface StructuredTripPlan {
  title: string;
  destination: string;
  startingCity: string;
  dateRangeLabel: string;
  durationDays: number;
  durationNights: number;
  travellers: number;
  preferredTransport: string;
  accommodationPreference: string;
  interests: string[];
  shortSummary: string;
  days: TripDayPlan[];
  markers: TripMapMarker[];
  routes: TripMapRoute[];
  budget: {
    currency: CurrencyCode;
    tierLabel: string;
    isEstimatedUserBudget: boolean;
    hasUserBudget: boolean;
    userBudgetTotal: number;
    userBudgetPerPerson: number;
    estimatedTotal: number;
    estimatedPerPerson: number;
    remainingOrOver: number;
    isOverBudget: boolean;
    categories: BudgetCategoryRow[];
  };
  agentContributions: AgentContributionItem[];
}

function addDaysToIso(isoDate: string, offset: number): string {
  const base = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setDate(base.getDate() + offset);
  return base.toISOString().slice(0, 10);
}

function isLisbonDestination(destination: string): boolean {
  return destination.toLowerCase().includes('lisbon');
}

function buildSampleDays(
  destination: string,
  dayCount: number,
  departureDate: string,
  accommodationName: string,
  transportLabel: string,
  interests: string[]
): TripDayPlan[] {
  const isLisbon = isLisbonDestination(destination);
  const interestSuffix =
    interests.length > 0
      ? ` with focus on ${interests.slice(0, 2).join(' and ').toLowerCase()}`
      : '';

  const lisbonTemplates = [
    {
      title: 'Arrival & Historic Center',
      morning: `Arrive via ${transportLabel.toLowerCase()}, check in or drop bags at ${accommodationName}, and enjoy a light coffee nearby.`,
      afternoon: 'Walk through Baixa squares, browse local artisan shops, and ride the Santa Justa area lookout.',
      evening: 'Unhurried dinner in Chiado followed by an evening stroll along the riverfront promenade.',
      sightseeing: ['Baixa District', 'Praça do Comércio', 'Chiado Terraces'],
      travelBetween: 'Sample local travel: Walkable central route with optional metro or tram ride.',
    },
    {
      title: 'Old Quarters & Viewpoints',
      morning: 'Explore cobbled lanes in Alfama and pause at Miradouro de Santa Luzia for wide city views.',
      afternoon: 'Visit São Jorge Castle grounds and enjoy a casual lunch at a neighborhood café.',
      evening: 'Relaxed sunset viewpoint stop and traditional local dinner.',
      sightseeing: ['Alfama Lanes', 'Santa Luzia Overlook', 'Castle Hill'],
      travelBetween: 'Sample local travel: Historic tram or short ride-share between hillside stops.',
    },
    {
      title: 'Riverside Heritage & Markets',
      morning: 'Head along the Tagus riverfront toward Belém for historic monuments and waterfront gardens.',
      afternoon: 'Sample local pastries, browse a calm food hall or craft market, and enjoy museum time.',
      evening: 'Return toward the central neighborhood for a quiet dinner near your stay.',
      sightseeing: ['Belém Waterfront', 'Heritage Monastery Area', 'Riverside Market'],
      travelBetween: 'Sample local travel: Regional coastal train or surface tram line.',
    },
    {
      title: 'Slow Morning & Departure',
      morning: 'Easy breakfast near your accommodation, final neighborhood walk, and souvenir browsing.',
      afternoon: `Check out from ${accommodationName} and head to your departure station or airport.`,
      evening: 'Return journey home.',
      sightseeing: ['Príncipe Real Garden', 'Local Bakery Stop'],
      travelBetween: `Sample local travel: Direct ${transportLabel.toLowerCase()} transfer back to departure hub.`,
    },
  ];

  const genericTemplates = [
    {
      title: 'Arrival & Neighborhood Walk',
      morning: `Arrive in ${destination} via ${transportLabel.toLowerCase()}, settle into ${accommodationName}, and get oriented nearby.`,
      afternoon: `Explore the central square and main historic streets of ${destination}${interestSuffix}.`,
      evening: 'Relaxed local dinner and quiet walk back to your stay.',
      sightseeing: [`${destination} Central Square`, 'Old Town Promenade'],
      travelBetween: 'Sample local travel: Walkable center with easy local transit links.',
    },
    {
      title: 'Cultural Landmarks & Markets',
      morning: `Visit top heritage landmarks and viewpoints across ${destination}.`,
      afternoon: 'Browse a neighborhood market and stop for a slow lunch at a local café.',
      evening: 'Golden-hour scenic overlook and casual dinner nearby.',
      sightseeing: [`${destination} Museum Quarter`, 'Hillside Viewpoint', 'Local Market'],
      travelBetween: 'Sample local travel: Short metro, bus, or tram rides between districts.',
    },
    {
      title: 'Parks, Waterfront & Local Flavors',
      morning: 'Spend a relaxed morning in the main city park or waterfront district.',
      afternoon: `Enjoy an unhurried afternoon${interestSuffix} or optional guided neighborhood walk.`,
      evening: 'Favorite local restaurant near your accommodation.',
      sightseeing: ['City Botanical Park', 'Waterfront District'],
      travelBetween: 'Sample local travel: Mostly flat walking route with optional local transit.',
    },
    {
      title: 'Easy Morning & Departure',
      morning: 'Enjoy morning coffee, pack calmly, and pick up any small keepsakes.',
      afternoon: `Check out from ${accommodationName} and travel to your departure point.`,
      evening: 'Return journey home.',
      sightseeing: ['Artisan Café Street', 'Departure Station / Hub'],
      travelBetween: `Sample local travel: Direct transfer for your ${transportLabel.toLowerCase()} connection.`,
    },
  ];

  const source = isLisbon ? lisbonTemplates : genericTemplates;
  const clampedDays = Math.max(1, Math.min(dayCount, 7));

  return Array.from({ length: clampedDays }, (_, idx) => {
    const template =
      idx === clampedDays - 1 && clampedDays > 1
        ? source[3]
        : source[idx % 3];
    const dateIso = departureDate ? addDaysToIso(departureDate, idx) : '';
    const dateLabel = dateIso ? formatShortDate(dateIso) : `Flexible day ${idx + 1}`;
    return {
      dayNumber: idx + 1,
      dateLabel,
      title: template.title,
      morning: template.morning,
      afternoon: template.afternoon,
      evening: template.evening,
      sightseeing: template.sightseeing,
      travelBetween: template.travelBetween,
      accommodation:
        idx === clampedDays - 1 && clampedDays > 1
          ? `Check-out from ${accommodationName} (sample stay)`
          : `${accommodationName} (sample stay — availability not checked)`,
    };
  });
}

function buildSampleMapData(
  destination: string,
  accommodationName: string,
  dayCount: number
): { markers: TripMapMarker[]; routes: TripMapRoute[] } {
  const isLisbon = isLisbonDestination(destination);
  const clampedDays = Math.max(1, Math.min(dayCount, 4));

  const rawMarkers: Omit<TripMapMarker, 'coordinates'>[] = isLisbon
    ? [
        {
          id: 'm-station',
          order: 1,
          day: 1,
          name: 'Central Arrival Hub',
          kind: 'transit',
          area: 'City Gateway',
          summary: 'Sample arrival station or airport transfer stop for starting your itinerary.',
          note: 'Sample transit marker — live timetables not checked.',
          x: 160,
          y: 255,
        },
        {
          id: 'm-hotel',
          order: 2,
          day: 1,
          name: accommodationName,
          kind: 'hotel',
          area: 'Central Baixa / Chiado',
          summary: 'Suggested quiet stay near walkable streets and transit connections.',
          note: 'Sample accommodation pin — not a confirmed booking.',
          x: 420,
          y: 295,
        },
        {
          id: 'm-baixa',
          order: 3,
          day: 1,
          name: 'Baixa & River Square',
          kind: 'sightseeing',
          area: 'Baixa District',
          summary: 'Open waterfront plaza and classic pedestrian avenues.',
          note: 'Sample sightseeing stop.',
          x: 495,
          y: 365,
        },
        {
          id: 'm-alfama',
          order: 4,
          day: Math.min(2, clampedDays),
          name: 'Alfama & Castle Overlook',
          kind: 'sightseeing',
          area: 'Old Quarter',
          summary: 'Historic hillside alleys, tiled façades, and panoramic city viewpoints.',
          note: 'Sample sightseeing stop.',
          x: 685,
          y: 245,
        },
        {
          id: 'm-belem',
          order: 5,
          day: Math.min(3, clampedDays),
          name: 'Belém Waterfront & Market',
          kind: 'sightseeing',
          area: 'West Riverside',
          summary: 'Coastal promenade, cultural monuments, and local pastry cafés.',
          note: 'Sample sightseeing stop.',
          x: 245,
          y: 390,
        },
        {
          id: 'm-garden',
          order: 6,
          day: clampedDays,
          name: 'Príncipe Real Garden',
          kind: 'sightseeing',
          area: 'Upper Center',
          summary: 'Shaded neighborhood park ideal for a calm morning before departure.',
          note: 'Sample sightseeing stop.',
          x: 370,
          y: 155,
        },
      ]
    : [
        {
          id: 'm-station',
          order: 1,
          day: 1,
          name: `${destination} Arrival Hub`,
          kind: 'transit',
          area: 'Main Gateway',
          summary: `Sample station or airport transfer stop connecting into ${destination}.`,
          note: 'Sample transit marker — live schedules not checked.',
          x: 170,
          y: 250,
        },
        {
          id: 'm-hotel',
          order: 2,
          day: 1,
          name: accommodationName,
          kind: 'hotel',
          area: 'Central Neighborhood',
          summary: 'Sample accommodation selected for calm surroundings and transit access.',
          note: 'Sample accommodation pin — availability not checked.',
          x: 410,
          y: 280,
        },
        {
          id: 'm-square',
          order: 3,
          day: 1,
          name: `${destination} Historic Square`,
          kind: 'sightseeing',
          area: 'Old Town',
          summary: 'Central gathering square surrounded by cafés and walkable lanes.',
          note: 'Sample sightseeing stop.',
          x: 525,
          y: 345,
        },
        {
          id: 'm-quarter',
          order: 4,
          day: Math.min(2, clampedDays),
          name: 'Museum & Overlook Hill',
          kind: 'sightseeing',
          area: 'Cultural Quarter',
          summary: 'Local heritage museums paired with a relaxed panoramic lookout.',
          note: 'Sample sightseeing stop.',
          x: 705,
          y: 225,
        },
        {
          id: 'm-market',
          order: 5,
          day: Math.min(3, clampedDays),
          name: 'Waterfront Market District',
          kind: 'sightseeing',
          area: 'Riverside / Coast',
          summary: 'Food stalls, craft stands, and easy waterfront seating.',
          note: 'Sample sightseeing stop.',
          x: 270,
          y: 390,
        },
        {
          id: 'm-park',
          order: 6,
          day: clampedDays,
          name: 'City Botanical Park',
          kind: 'sightseeing',
          area: 'North Garden District',
          summary: 'Quiet green space for a relaxed final morning stroll.',
          note: 'Sample sightseeing stop.',
          x: 385,
          y: 145,
        },
      ];

  const markers: TripMapMarker[] = rawMarkers.map((m) => ({
    ...m,
    coordinates: null,
  }));

  const routes: TripMapRoute[] = [
    {
      id: 'r-1',
      day: 1,
      fromMarkerId: 'm-station',
      toMarkerId: 'm-hotel',
      modeLabel: 'Sample transfer',
    },
    {
      id: 'r-2',
      day: 1,
      fromMarkerId: 'm-hotel',
      toMarkerId: isLisbon ? 'm-baixa' : 'm-square',
      modeLabel: 'Walkable route',
    },
    {
      id: 'r-3',
      day: Math.min(2, clampedDays),
      fromMarkerId: isLisbon ? 'm-baixa' : 'm-square',
      toMarkerId: isLisbon ? 'm-alfama' : 'm-quarter',
      modeLabel: 'Sample transit',
    },
    {
      id: 'r-4',
      day: Math.min(3, clampedDays),
      fromMarkerId: 'm-hotel',
      toMarkerId: isLisbon ? 'm-belem' : 'm-market',
      modeLabel: 'Sample transit',
    },
    {
      id: 'r-5',
      day: clampedDays,
      fromMarkerId: 'm-hotel',
      toMarkerId: isLisbon ? 'm-garden' : 'm-park',
      modeLabel: 'Walkable route',
    },
  ];

  return { markers, routes };
}

export function buildTripPlanFromTask(task: UserTask): StructuredTripPlan {
  const details = task.travelDetails;
  const destination =
    details?.destination?.trim() || extractDestinationHint(task.prompt) || 'Lisbon';
  const startingCity = details?.startingCity?.trim() || '';
  const travellers = Math.max(1, details?.travellers ?? 2);
  const duration = details
    ? getTripDuration(details.departureDate, details.returnDate)
    : null;
  const durationDays = duration ? Math.max(1, duration.days) : 4;
  const durationNights = duration ? duration.nights : 3;
  const preferredTransport = details?.preferredTransport || 'Train or flight';
  const accommodationPreference =
    details?.accommodationPreference && details.accommodationPreference !== 'No preference'
      ? details.accommodationPreference
      : 'Boutique stay';
  const interests = details?.interests ?? [];

  const accommodationName = isLisbonDestination(destination)
    ? accommodationPreference === 'Hostel'
      ? 'Lisbon Courtyard Hostel'
      : 'Courtyard Guesthouse Lisbon'
    : `${accommodationPreference} near ${destination} Center`;

  const dateRangeLabel =
    details?.departureDate || details?.returnDate
      ? `${formatShortDate(details.departureDate)} – ${formatShortDate(details.returnDate)}`
      : `${durationDays} flexible days`;

  // Honest sample budget calculation
  const currency: CurrencyCode = details?.currency ?? DEFAULT_CURRENCY;
  const currencyOpt = getCurrencyOption(currency);
  const tierId =
    details && details.budgetTier !== 'custom' ? details.budgetTier : 'standard';
  const tierObj = DEMO_BUDGET_TIERS.find((t) => t.id === tierId) ?? DEMO_BUDGET_TIERS[1];
  const baseTierEstimateTotal = Math.round(
    tierObj.dailyPerPersonBase * currencyOpt.demoScale * durationDays * travellers
  );

  const userBudgetNum = details?.totalBudget ? Number(details.totalBudget) : 0;
  const hasUserBudget = Number.isFinite(userBudgetNum) && userBudgetNum > 0;
  const userBudgetTotal = hasUserBudget ? Math.round(userBudgetNum) : baseTierEstimateTotal;
  const userBudgetPerPerson = Math.round(userBudgetTotal / travellers);

  // Use baseline tier cost when user enters a custom budget so users can genuinely see under/over budget!
  // For preset tiers, apply a realistic slight cushion (~94% of tier target) so remaining budget reads clearly.
  const estimatedTotal = details?.budgetTier === 'custom' && hasUserBudget
    ? Math.round(baseTierEstimateTotal)
    : Math.round(baseTierEstimateTotal * 0.94);

  const weights: {
    id: string;
    label: string;
    pct: number;
    note: string;
    color: string;
  }[] = [
    {
      id: 'transport',
      label: 'Transport',
      pct: 0.22,
      note: `${preferredTransport} arrival estimate`,
      color: '#244D3A',
    },
    {
      id: 'accommodation',
      label: 'Accommodation',
      pct: 0.34,
      note: `${Math.max(1, durationNights)} ${durationNights === 1 ? 'night' : 'nights'} · ${accommodationPreference}`,
      color: '#3D6F55',
    },
    {
      id: 'food',
      label: 'Food',
      pct: 0.19,
      note: 'Daily meals & local cafés',
      color: '#5F8F72',
    },
    {
      id: 'sightseeing',
      label: 'Sightseeing and activities',
      pct: 0.10,
      note: 'Museums, overlooks & entries',
      color: '#86A98D',
    },
    {
      id: 'local',
      label: 'Local travel',
      pct: 0.06,
      note: 'Metro, tram & short transfers',
      color: '#A9BDA6',
    },
    {
      id: 'buffer',
      label: 'Emergency buffer',
      pct: 0.09,
      note: 'Unplanned changes or extras',
      color: '#CBD6C7',
    },
  ];

  let runningTotal = 0;
  const categories: BudgetCategoryRow[] = weights.map((w, idx) => {
    const isLast = idx === weights.length - 1;
    const totalUsd = isLast
      ? Math.max(0, estimatedTotal - runningTotal)
      : Math.round(estimatedTotal * w.pct);
    runningTotal += totalUsd;
    return {
      id: w.id,
      label: w.label,
      totalUsd,
      perPersonUsd: Math.round(totalUsd / travellers),
      sharePct: Math.round(w.pct * 100),
      note: w.note,
      color: w.color,
    };
  });

  const estimatedPerPerson = Math.round(estimatedTotal / travellers);
  const remainingOrOver = userBudgetTotal - estimatedTotal;
  const isOverBudget = remainingOrOver < 0;

  const days = buildSampleDays(
    destination,
    durationDays,
    details?.departureDate ?? '',
    accommodationName,
    preferredTransport,
    interests
  );

  const { markers, routes } = buildSampleMapData(
    destination,
    accommodationName,
    durationDays
  );

  const findStep = (id: string) => task.steps.find((s) => s.agentId === id);
  const travelStep = findStep('travel-agent');
  const hotelStep = findStep('hotel-agent');
  const transportStep = findStep('transport-agent');
  const budgetStep = findStep('budget-agent');

  const agentContributions: AgentContributionItem[] = [
    {
      agentId: 'travel-agent',
      agentName: 'Travel Agent',
      role: 'Day-by-day itinerary',
      included: travelStep ? travelStep.approved : true,
      summary: `Organized a balanced ${durationDays}-day route around ${destination}${
        interests.length > 0 ? ` tailored to ${interests.slice(0, 2).join(' and ').toLowerCase()}` : ''
      }.`,
      detail:
        travelStep?.outputText ??
        `Grouped sightseeing neighborhoods by day so travel stays relaxed and realistic.`,
    },
    {
      agentId: 'hotel-agent',
      agentName: 'Hotel Agent',
      role: 'Accommodation guidance',
      included: hotelStep ? hotelStep.approved : true,
      summary: `Suggested ${accommodationName} (${accommodationPreference.toLowerCase()}) in a walkable area near transit.`,
      detail:
        hotelStep?.outputText ??
        'Prioritized calm central streets with flexible sample cancellation notes. No room was booked.',
    },
    {
      agentId: 'transport-agent',
      agentName: 'Transport Agent',
      role: 'Arrival & local routes',
      included: transportStep ? transportStep.approved : true,
      summary: `Outlined ${preferredTransport.toLowerCase()} arrival options${
        startingCity ? ` from ${startingCity}` : ''
      } and sample daily transit passes.`,
      detail:
        transportStep?.outputText ??
        'Paired arrival connections with walkable daily routes. Live timetables and fares are not checked.',
    },
    {
      agentId: 'budget-agent',
      agentName: 'Budget Agent',
      role: 'Estimated cost breakdown',
      included: budgetStep ? budgetStep.approved : true,
      summary: `Grouped sample costs into 6 categories totaling ${formatCurrency(estimatedTotal, currency)} (${formatCurrency(
        estimatedPerPerson,
        currency
      )} per person).`,
      detail:
        budgetStep?.outputText ??
        `Reserved ~9% as an emergency buffer against ${
          isOverBudget
            ? `a custom budget currently short by ${formatCurrency(Math.abs(remainingOrOver), currency)}.`
            : `your target budget with ${formatCurrency(remainingOrOver, currency)} estimated remaining.`
        }`,
    },
  ];

  const tierLabel =
    details?.budgetTier === 'custom'
      ? 'Custom budget'
      : `${tierObj.label} (demo estimate)`;

  return {
    title: task.title,
    destination,
    startingCity,
    dateRangeLabel,
    durationDays,
    durationNights,
    travellers,
    preferredTransport,
    accommodationPreference,
    interests,
    shortSummary: `A ${durationDays}-day demo trip outline for ${destination}${
      startingCity ? ` starting from ${startingCity}` : ''
    } for ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}, combining ${accommodationPreference.toLowerCase()} stay ideas, ${preferredTransport.toLowerCase()} routes, and sample cost estimates.`,
    days,
    markers,
    routes,
    budget: {
      currency,
      tierLabel,
      isEstimatedUserBudget: details?.isEstimatedBudget ?? true,
      hasUserBudget,
      userBudgetTotal,
      userBudgetPerPerson,
      estimatedTotal,
      estimatedPerPerson,
      remainingOrOver,
      isOverBudget,
      categories,
    },
    agentContributions,
  };
}

export function buildTripPlainTextSummary(plan: StructuredTripPlan): string {
  const code = plan.budget.currency;
  const lines: string[] = [
    `AgentBridge Trip Summary (Demo Estimates — Live prices & exchange rates not checked)`,
    `================================================================`,
    `Destination: ${plan.destination}`,
    plan.startingCity ? `Starting city: ${plan.startingCity}` : '',
    `Dates: ${plan.dateRangeLabel} (${plan.durationDays} days)`,
    `Travellers: ${plan.travellers}`,
    `Preferred transport: ${plan.preferredTransport}`,
    `Accommodation: ${plan.accommodationPreference}`,
    plan.interests.length > 0 ? `Interests: ${plan.interests.join(', ')}` : '',
    ``,
    `Budget Estimate (${code}, Demo Only):`,
    `- User budget: ${formatCurrency(plan.budget.userBudgetTotal, code)} (${formatCurrency(plan.budget.userBudgetPerPerson, code)}/person)`,
    `- Estimated spending: ${formatCurrency(plan.budget.estimatedTotal, code)} (${formatCurrency(plan.budget.estimatedPerPerson, code)}/person)`,
    plan.budget.isOverBudget
      ? `- Over budget by: ${formatCurrency(Math.abs(plan.budget.remainingOrOver), code)}`
      : `- Remaining budget: ${formatCurrency(plan.budget.remainingOrOver, code)}`,
    ``,
    ...plan.budget.categories.map(
      (c) => `  • ${c.label}: ${formatCurrency(c.totalUsd, code)} (${formatCurrency(c.perPersonUsd, code)}/person)`
    ),
    ``,
    `Day-by-Day Itinerary:`,
  ].filter((line) => line !== undefined);

  for (const day of plan.days) {
    lines.push(``);
    lines.push(`Day ${day.dayNumber} (${day.dateLabel}) — ${day.title}`);
    lines.push(`  Morning: ${day.morning}`);
    lines.push(`  Afternoon: ${day.afternoon}`);
    lines.push(`  Evening: ${day.evening}`);
    lines.push(`  Sightseeing: ${day.sightseeing.join(', ')}`);
    lines.push(`  Travel: ${day.travelBetween}`);
    lines.push(`  Stay: ${day.accommodation}`);
  }

  return lines.filter((line) => line !== '').join('\n');
}

export function exportTripPlanToPdf(plan: StructuredTripPlan): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 52) {
      doc.addPage();
      y = 52;
    }
  };

  // Header band
  doc.setFillColor(36, 77, 58);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(`Trip to ${plan.destination}`, margin, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    'AgentBridge Combined Itinerary  ·  Demo estimates only (live prices & availability not checked)',
    margin,
    64
  );

  y = 114;
  doc.setTextColor(23, 43, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Trip Overview', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(73, 96, 84);
  const code = plan.budget.currency;
  const overviewLines = [
    `Dates: ${plan.dateRangeLabel} (${plan.durationDays} days)`,
    `Travellers: ${plan.travellers}   |   Transport: ${plan.preferredTransport}   |   Stay: ${plan.accommodationPreference}`,
    `User budget: ${formatCurrencyAscii(plan.budget.userBudgetTotal, code)}   |   Estimated cost: ${formatCurrencyAscii(plan.budget.estimatedTotal, code)} (${formatCurrencyAscii(plan.budget.estimatedPerPerson, code)}/person)`,
  ];
  for (const line of overviewLines) {
    doc.text(line, margin, y);
    y += 15;
  }

  y += 6;
  const summaryWrapped = doc.splitTextToSize(plan.shortSummary, maxWidth);
  doc.text(summaryWrapped, margin, y);
  y += summaryWrapped.length * 14 + 14;

  // Budget Breakdown
  ensureSpace(150);
  doc.setTextColor(23, 43, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Budget Breakdown (Demo Estimates, ${code})`, margin, y);
  y += 18;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  for (const cat of plan.budget.categories) {
    ensureSpace(18);
    doc.setTextColor(23, 43, 34);
    doc.text(cat.label, margin, y);
    doc.setTextColor(73, 96, 84);
    doc.text(
      `${formatCurrencyAscii(cat.totalUsd, code)} total  (${formatCurrencyAscii(cat.perPersonUsd, code)}/person)`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
    y += 16;
  }

  y += 4;
  doc.setDrawColor(212, 223, 208);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 77, 58);
  doc.text('Total estimated cost', margin, y);
  doc.text(
    `${formatCurrencyAscii(plan.budget.estimatedTotal, code)} (${formatCurrencyAscii(plan.budget.estimatedPerPerson, code)}/person)`,
    pageWidth - margin,
    y,
    { align: 'right' }
  );
  y += 28;

  // Day-by-Day Itinerary
  doc.setTextColor(23, 43, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  ensureSpace(40);
  doc.text('Day-by-Day Itinerary', margin, y);
  y += 20;

  for (const day of plan.days) {
    ensureSpace(120);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(36, 77, 58);
    doc.text(`Day ${day.dayNumber} · ${day.dateLabel} — ${day.title}`, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(47, 69, 59);

    const blocks = [
      `Morning: ${day.morning}`,
      `Afternoon: ${day.afternoon}`,
      `Evening: ${day.evening}`,
      `Sightseeing: ${day.sightseeing.join(', ')}`,
      `Transit: ${day.travelBetween}`,
      `Stay: ${day.accommodation}`,
    ];

    for (const block of blocks) {
      const wrapped = doc.splitTextToSize(block, maxWidth - 10);
      ensureSpace(wrapped.length * 13 + 4);
      doc.text(wrapped, margin + 8, y);
      y += wrapped.length * 13 + 2;
    }
    y += 12;
  }

  const safeSlug = plan.destination.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`agentbridge-${safeSlug || 'trip'}-itinerary.pdf`);
}
