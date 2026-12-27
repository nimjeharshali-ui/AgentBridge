import type { Agent, AgentCategory, AgentPermission } from '../types/agentBridge';

/**
 * Real Open Agentic Web (WWAW MVP Profile 0.3) manifest & network discovery service.
 *
 * Follows the official specification rules:
 * - Fetches public JSON artifacts directly from the browser with CORS (credentials: 'omit').
 * - Never sends user API keys, cookies, or private context during discovery.
 * - Fails closed with a clear error message if CORS, HTTPS/URL format, manifest shape,
 *   or resolved network structure is invalid.
 * - Does not bypass browser security controls or invent fake/fallback agents.
 */

export interface ManifestNetworkEntry {
  name: string;
  front_man: string;
  hocon: string;
  description?: string;
  tags?: string[];
  sample_queries?: string[];
}

export interface AgentManifest {
  brand?: string;
  networks: ManifestNetworkEntry[];
  llm_router?: {
    base_url?: string;
    byok_router?: string;
    mock?: boolean;
  };
  allowed_peers?: string[];
  peer_policy?: {
    mode?: string;
    deny_origins?: string[];
    note?: string;
  };
  actions?: {
    version?: number;
    module?: string;
    bridge?: string;
    agentTools?: string[];
  };
}

export interface NetworkToolEntry {
  name?: string;
  toolbox?: string;
  function?: {
    description?: string;
  };
  instructions?: string;
  tools?: unknown[];
}

export interface ResolvedNetwork {
  metadata?: {
    description?: string;
    sample_queries?: string[];
  };
  llm_config?: {
    model_name?: string;
  };
  tools: NetworkToolEntry[];
}

export type ApproveDiscoveryOrigin = (
  origin: string,
  purpose: string
) => Promise<boolean>;

export interface DiscoveryResult {
  ok: true;
  manifestUrl: string;
  origin: string;
  agents: Agent[];
}

export interface DiscoveryError {
  ok: false;
  error: string;
}

export type AgentSourceKind = 'Local' | 'Demo' | 'External';

export function getAgentSourceKind(agent: Pick<Agent, 'listingType' | 'origin' | 'agenticWeb'>): AgentSourceKind {
  if (agent.listingType === 'demo') return 'Demo';
  const candidate = agent.agenticWeb?.networkUrl || agent.agenticWeb?.manifestUrl || agent.origin;
  try {
    const parsed = candidate.includes('://') ? new URL(candidate) : new URL(`https://${candidate}`);
    if (isLoopbackHost(parsed.hostname)) return 'Local';
  } catch {
    if (/^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?$/i.test(agent.origin.trim())) {
      return 'Local';
    }
  }
  return 'External';
}

export interface AgentConnectionVerificationResult {
  ok: true;
  verifiedAt: string;
  latencyMs: number;
  manifestUrl: string;
  hoconUrl: string;
  frontMan: string;
}

export interface AgentConnectionVerificationError {
  ok: false;
  code: 'NOT_PUBLISHED' | 'INVALID_ORIGIN' | 'TIMEOUT' | 'UNREACHABLE' | 'INVALID_MANIFEST' | 'DENIED';
  error: string;
}

/**
 * Verifies a published Open Agentic Web agent is genuinely reachable and valid
 * by re-fetching its public manifest and network definition without credentials.
 */
export async function verifyAgentConnection(
  agent: Agent,
  approveOrigin?: ApproveDiscoveryOrigin,
  timeoutMs = 8000
): Promise<AgentConnectionVerificationResult | AgentConnectionVerificationError> {
  if (agent.listingType !== 'published' || !agent.agenticWeb) {
    return {
      ok: false,
      code: 'NOT_PUBLISHED',
      error: 'Demo agents are local previews and cannot establish a live agent connection.',
    };
  }

  const { manifestUrl, hoconUrl, networkName, frontMan } = agent.agenticWeb;
  let manifestDest: URL;
  try {
    manifestDest = new URL(manifestUrl);
  } catch {
    return { ok: false, code: 'INVALID_ORIGIN', error: `Invalid manifest URL: ${manifestUrl}` };
  }

  if (manifestDest.protocol === 'http:' && !isLoopbackHost(manifestDest.hostname)) {
    return {
      ok: false,
      code: 'INVALID_ORIGIN',
      error: 'HTTPS is required to verify remote external agents.',
    };
  }

  if (approveOrigin) {
    const approved = await approveOrigin(manifestDest.origin, 'verify agent manifest');
    if (!approved) {
      return {
        ok: false,
        code: 'DENIED',
        error: `Connection check was not approved for ${manifestDest.origin}.`,
      };
    }
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const manifestRes = await fetch(manifestUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    });
    if (!manifestRes.ok) {
      return {
        ok: false,
        code: 'UNREACHABLE',
        error: `Manifest endpoint returned HTTP ${manifestRes.status} (${manifestUrl}).`,
      };
    }
    const manifest = (await manifestRes.json()) as AgentManifest;
    const entry = Array.isArray(manifest?.networks)
      ? manifest.networks.find((n) => n?.name === networkName && n?.front_man === frontMan)
      : undefined;
    if (!entry) {
      return {
        ok: false,
        code: 'INVALID_MANIFEST',
        error: `Network "${networkName}" (front agent "${frontMan}") is no longer declared in ${manifestUrl}.`,
      };
    }

    const networkRes = await fetch(hoconUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: controller.signal,
    });
    if (!networkRes.ok) {
      return {
        ok: false,
        code: 'UNREACHABLE',
        error: `Network definition returned HTTP ${networkRes.status} (${hoconUrl}).`,
      };
    }
    const network = (await networkRes.json()) as ResolvedNetwork;
    const frontAgent = Array.isArray(network?.tools)
      ? network.tools.find((t) => t?.name === frontMan)
      : undefined;
    if (!frontAgent) {
      return {
        ok: false,
        code: 'INVALID_MANIFEST',
        error: `Front agent "${frontMan}" was not found in ${hoconUrl}.`,
      };
    }

    return {
      ok: true,
      verifiedAt: new Date().toISOString(),
      latencyMs: Math.max(0, Date.now() - startedAt),
      manifestUrl,
      hoconUrl,
      frontMan,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        code: 'TIMEOUT',
        error: `Connection check timed out after ${timeoutMs} ms for ${manifestUrl}.`,
      };
    }
    return {
      ok: false,
      code: 'UNREACHABLE',
      error: `Could not reach ${manifestUrl}. Confirm the agent server is running and allows CORS.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '::1'
  );
}

function inferCategory(text: string): AgentCategory {
  const lower = text.toLowerCase();
  if (/travel|hotel|room|stay|guesthouse|tour|trip|booking|flight|train/.test(lower)) {
    return 'Travel';
  }
  if (/budget|price|cost|finance|invoice|payment|expense/.test(lower)) {
    return 'Finance';
  }
  if (/write|email|draft|copy|summary|pizza|menu|order/.test(lower)) {
    return 'Writing';
  }
  if (/schedule|plan|calendar|event|checklist|task/.test(lower)) {
    return 'Planning';
  }
  if (/support|help|faq|policy|customer/.test(lower)) {
    return 'Support';
  }
  return 'Research';
}

function humanizeNetworkName(name: string): string {
  return name
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function safeId(origin: string, networkName: string): string {
  const cleanedOrigin = origin.replace(/^https?:\/\//i, '').replace(/[^a-zA-Z0-9.-]+/g, '-');
  const cleanedName = networkName.replace(/[^a-zA-Z0-9_-]+/g, '-');
  return `oaw-${cleanedOrigin}-${cleanedName}`.toLowerCase();
}

/**
 * Resolve the user's input URL into a site base URL and optional exact network name,
 * matching WWAW MVP Spec section 3.2 (exact network name lookup when a network path is given).
 */
function parseTargetUrl(rawInput: string): {
  siteBaseUrl: string;
  requestedNetworkName: string | null;
  origin: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter an Open Agentic Web site URL or network URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'Invalid URL. Enter a full URL such as http://127.0.0.1:8080/tidewhistle_guesthouse or https://example.com'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// (local development) and https:// URLs are supported.');
  }

  if (parsed.protocol === 'http:' && !isLoopbackHost(parsed.hostname)) {
    throw new Error(
      'HTTPS is required for remote agent sites. Plain HTTP is only allowed for localhost / 127.0.0.1 / [::1].'
    );
  }

  // Allow direct paste of .../agent-manifest.json
  if (parsed.pathname.endsWith('/agent-manifest.json')) {
    const basePath = parsed.pathname.slice(0, -'agent-manifest.json'.length);
    return {
      siteBaseUrl: `${parsed.origin}${basePath}`,
      requestedNetworkName: null,
      origin: parsed.origin,
    };
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  if (!normalizedPath || normalizedPath === '') {
    return {
      siteBaseUrl: `${parsed.origin}/`,
      requestedNetworkName: null,
      origin: parsed.origin,
    };
  }

  // Per MVP spec 3.2, final path component is treated as a requested network name
  const segments = normalizedPath.split('/').filter(Boolean);
  const lastSegment = decodeURIComponent(segments[segments.length - 1]);
  const parentSegments = segments.slice(0, -1);
  const siteBasePath = parentSegments.length > 0 ? `/${parentSegments.join('/')}/` : '/';

  return {
    siteBaseUrl: `${parsed.origin}${siteBasePath}`,
    requestedNetworkName: lastSegment,
    origin: parsed.origin,
  };
}

async function fetchPublicJson<T>(
  url: string,
  label: string,
  approveOrigin: ApproveDiscoveryOrigin,
  approvedOrigins: Set<string>
): Promise<T> {
  const destination = new URL(url);
  if (destination.protocol !== 'https:' && destination.protocol !== 'http:') {
    throw new Error(`${label} must use HTTP or HTTPS.`);
  }
  if (!approvedOrigins.has(destination.origin)) {
    const approved = await approveOrigin(destination.origin, label);
    if (!approved) {
      throw new Error(`Discovery was not approved for ${destination.origin}.`);
    }
    approvedOrigins.add(destination.origin);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
    });
  } catch {
    throw new Error(
      `Could not fetch ${label} at ${url}. Make sure the server allows browser CORS and that the URL does not redirect to another origin.`
    );
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch ${label} at ${url} (HTTP ${response.status}).`);
  }
  if (new URL(response.url).origin !== destination.origin) {
    throw new Error(`${label} redirected to an unapproved origin.`);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(`${label} at ${url} did not return valid JSON.`);
  }
}

export async function discoverAgenticWebSite(
  rawUrl: string,
  approveOrigin: ApproveDiscoveryOrigin
): Promise<DiscoveryResult | DiscoveryError> {
  try {
    const { siteBaseUrl, requestedNetworkName, origin } = parseTargetUrl(rawUrl);
    const approvedOrigins = new Set<string>();
    const manifestUrl = new URL('agent-manifest.json', siteBaseUrl).href;

    const manifest = await fetchPublicJson<AgentManifest>(
      manifestUrl,
      'agent-manifest.json',
      approveOrigin,
      approvedOrigins
    );

    if (!manifest || !Array.isArray(manifest.networks) || manifest.networks.length === 0) {
      return {
        ok: false,
        error: `No valid "networks" list found in ${manifestUrl}.`,
      };
    }
    const networkNames = new Set<string>();
    for (const entry of manifest.networks) {
      if (
        !entry ||
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        typeof entry.front_man !== 'string' ||
        !entry.front_man.trim() ||
        typeof entry.hocon !== 'string' ||
        !entry.hocon.trim()
      ) {
        return {
          ok: false,
          error: `A network entry in ${manifestUrl} is missing required fields (name, front_man, or hocon).`,
        };
      }
      if (networkNames.has(entry.name)) {
        return {
          ok: false,
          error: `Manifest ${manifestUrl} contains duplicate network name "${entry.name}".`,
        };
      }
      networkNames.add(entry.name);
    }

    let targetEntries = manifest.networks;
    if (requestedNetworkName) {
      const exact = manifest.networks.find((n) => n?.name === requestedNetworkName);
      if (!exact) {
        const available = manifest.networks.map((n) => n.name).filter(Boolean).join(', ');
        return {
          ok: false,
          error: `Network "${requestedNetworkName}" was not found in ${manifestUrl}. Available networks: ${available || 'none'}.`,
        };
      }
      targetEntries = [exact];
    }

    return await buildAgentsFromManifest(
      manifest,
      siteBaseUrl,
      manifestUrl,
      origin,
      targetEntries,
      approveOrigin,
      approvedOrigins
    );
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Discovery failed.',
    };
  }
}

async function buildAgentsFromManifest(
  manifest: AgentManifest,
  siteBaseUrl: string,
  manifestUrl: string,
  origin: string,
  entries: ManifestNetworkEntry[],
  approveOrigin: ApproveDiscoveryOrigin,
  approvedOrigins: Set<string>
): Promise<DiscoveryResult | DiscoveryError> {
  const agents: Agent[] = [];
  const fetchedAt = new Date().toISOString();
  const actionTools = Array.isArray(manifest.actions?.agentTools)
    ? manifest.actions!.agentTools.filter((t): t is string => typeof t === 'string')
    : [];

  for (const entry of entries) {
    let hoconUrl: string;
    try {
      hoconUrl = new URL(entry.hocon, siteBaseUrl).href;
    } catch {
      return { ok: false, error: `Network "${entry.name}" has an invalid hocon URL.` };
    }
    const network = await fetchPublicJson<ResolvedNetwork>(
      hoconUrl,
      `${entry.name} network file`,
      approveOrigin,
      approvedOrigins
    );

    if (!network || !Array.isArray(network.tools)) {
      return {
        ok: false,
        error: `Network definition at ${hoconUrl} is missing a valid "tools" array.`,
      };
    }
    const agentNames = new Set<string>();
    for (const tool of network.tools) {
      if (!tool || typeof tool.name !== 'string' || !tool.name.trim()) {
        return {
          ok: false,
          error: `Network definition at ${hoconUrl} contains an agent/tool without a name.`,
        };
      }
      if (agentNames.has(tool.name)) {
        return {
          ok: false,
          error: `Network definition at ${hoconUrl} contains duplicate agent/tool name "${tool.name}".`,
        };
      }
      agentNames.add(tool.name);
    }

    const frontAgent = network.tools.find((t) => t?.name === entry.front_man);
    if (!frontAgent) {
      return {
        ok: false,
        error: `Front agent "${entry.front_man}" was not found inside ${hoconUrl}.`,
      };
    }

    const description =
      entry.description?.trim() ||
      network.metadata?.description?.trim() ||
      frontAgent.function?.description?.trim() ||
      `Published Open Agentic Web network "${entry.name}".`;

    const sampleQueries =
      entry.sample_queries && entry.sample_queries.length > 0
        ? entry.sample_queries
        : network.metadata?.sample_queries ?? [];

    const internalAgents = network.tools.filter((t) => t.name && !t.toolbox);
    const partnerUrls = Array.isArray(frontAgent.tools)
      ? frontAgent.tools.filter(
          (t): t is string => typeof t === 'string' && /^https?:\/\//i.test(t)
        )
      : [];

    const capabilities: string[] = [
      `Entry agent: ${entry.front_man}`,
      `${internalAgents.length} published ${internalAgents.length === 1 ? 'agent' : 'agents'} in network`,
    ];
    if (actionTools.length > 0) {
      capabilities.push(`${actionTools.length} declared site actions`);
    }
    if (partnerUrls.length > 0) {
      capabilities.push(`${partnerUrls.length} linked partner ${partnerUrls.length === 1 ? 'network' : 'networks'}`);
    }

    const permissions: AgentPermission[] = [
      {
        id: `${entry.name}-manifest-read`,
        label: 'Read public agent network definition',
        description: `Loads ${entry.hocon} from ${origin} without sending your API key or cookies.`,
        enabled: true,
      },
      {
        id: `${entry.name}-consent`,
        label: 'Ask before contacting this site',
        description:
          'Requests your approval before sharing any task request with this external origin.',
        enabled: true,
      },
    ];

    const networkUrl = new URL(entry.name, siteBaseUrl).href;
    const category = inferCategory(`${manifest.brand ?? ''} ${entry.name} ${description}`);

    agents.push({
      id: safeId(origin, entry.name),
      name: manifest.brand?.trim() || humanizeNetworkName(entry.name),
      provider: manifest.brand?.trim() || new URL(origin).host,
      origin: new URL(origin).host,
      listingType: 'published',
      category,
      icon: category === 'Travel' ? 'compass' : category === 'Finance' ? 'wallet' : 'file',
      shortTagline: `Open Agentic Web · ${entry.front_man}`,
      whatItDoes: description,
      capabilities: capabilities.slice(0, 4),
      infoNeeded: 'Your explicit approval and task request before calling this network.',
      resultProvided: `Responses from ${entry.front_man} (runs locally via browser runtime when executed).`,
      fullDescription: `${description}\n\nDiscovered directly from ${manifestUrl}. Network definition: ${hoconUrl}.`,
      samplePrompt: sampleQueries[0] || `Ask ${manifest.brand || entry.name} what it can help with.`,
      featuredOnHome: false,
      pricingLabel: 'BYOK / Published',
      connected: false,
      connectionStatus: 'never',
      paused: false,
      lastUsed: null,
      connectedAt: null,
      lastCommunication: null,
      permissions,
      agenticWeb: {
        networkName: entry.name,
        networkUrl,
        manifestUrl,
        hoconUrl,
        frontMan: entry.front_man,
        peerPolicyMode: manifest.peer_policy?.mode ?? 'unspecified',
        allowedPeers: Array.isArray(manifest.allowed_peers) ? manifest.allowed_peers : [],
        actionToolNames: actionTools,
        sampleQueries,
        defaultRouterUrl: manifest.llm_router?.base_url || manifest.llm_router?.byok_router,
        defaultModel: network.llm_config?.model_name,
        fetchedAt,
      },
    });
  }

  return {
    ok: true,
    manifestUrl,
    origin,
    agents,
  };
}
