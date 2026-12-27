import assert from 'node:assert/strict';
import test from 'node:test';
import {
  discoverAgenticWebSite,
  getAgentSourceKind,
  verifyAgentConnection,
} from './agenticWebService';

function installArtifactFetch(
  t: test.TestContext,
  artifacts: Record<string, unknown>
): string[] {
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requestedUrls.push(url);
    assert.equal(init?.method, 'GET');
    assert.equal(init?.mode, 'cors');
    assert.equal(init?.credentials, 'omit');
    assert.equal(init?.redirect, 'error');

    const artifact = artifacts[url];
    if (artifact === undefined) {
      return new Response('Not found', { status: 404 });
    }

    const response = new Response(JSON.stringify(artifact), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    Object.defineProperty(response, 'url', { value: url });
    return response;
  };

  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  return requestedUrls;
}

test('discovers only the exact network and omits browser credentials', async (t) => {
  const baseUrl = 'https://agents.example/agents/';
  const requestedUrls = installArtifactFetch(t, {
    [`${baseUrl}agent-manifest.json`]: {
      networks: [
        { name: 'travel', front_man: 'travel_assistant', hocon: './travel.json' },
        { name: 'finance', front_man: 'finance_assistant', hocon: './finance.json' },
      ],
    },
    [`${baseUrl}travel.json`]: {
      tools: [
        {
          name: 'travel_assistant',
          function: { description: 'Travel planning' },
          instructions: 'Use only provided facts.',
          tools: [],
        },
      ],
    },
  });
  const approvedOrigins: string[] = [];

  const result = await discoverAgenticWebSite(
    'https://agents.example/agents/travel',
    async (origin) => {
      approvedOrigins.push(origin);
      return true;
    }
  );

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.agents.map((agent) => agent.agenticWeb?.networkName), ['travel']);
  assert.equal(result.agents[0].listingType, 'published');
  assert.equal(result.agents[0].connected, false);
  assert.deepEqual(requestedUrls, [
    `${baseUrl}agent-manifest.json`,
    `${baseUrl}travel.json`,
  ]);
  assert.deepEqual(approvedOrigins, ['https://agents.example']);
});

test('does not fetch a similarly named network when the exact name is absent', async (t) => {
  const baseUrl = 'https://agents.example/';
  const requestedUrls = installArtifactFetch(t, {
    [`${baseUrl}agent-manifest.json`]: {
      networks: [
        { name: 'travel-planner', front_man: 'planner', hocon: './travel.json' },
      ],
    },
  });

  const result = await discoverAgenticWebSite(
    'https://agents.example/travel',
    async () => true
  );

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /Network "travel" was not found/);
  assert.deepEqual(requestedUrls, [`${baseUrl}agent-manifest.json`]);
});

test('requires approval for a second artifact origin and fails closed on denial', async (t) => {
  const manifestUrl = 'https://agents.example/agent-manifest.json';
  const requestedUrls = installArtifactFetch(t, {
    [manifestUrl]: {
      networks: [
        {
          name: 'research',
          front_man: 'research_assistant',
          hocon: 'https://cdn.example/research.json',
        },
      ],
    },
  });
  const approvalOrigins: string[] = [];

  const result = await discoverAgenticWebSite(
    'https://agents.example/research',
    async (origin) => {
      approvalOrigins.push(origin);
      return origin === 'https://agents.example';
    }
  );

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /Discovery was not approved for https:\/\/cdn\.example/);
  assert.deepEqual(approvalOrigins, ['https://agents.example', 'https://cdn.example']);
  assert.deepEqual(requestedUrls, [manifestUrl]);
});

test('rejects remote plain HTTP before making a discovery request', async (t) => {
  const requestedUrls = installArtifactFetch(t, {});
  let approvalRequested = false;

  const result = await discoverAgenticWebSite(
    'http://agents.example/research',
    async () => {
      approvalRequested = true;
      return true;
    }
  );

  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.error, /HTTPS is required for remote agent sites/);
  assert.equal(approvalRequested, false);
  assert.deepEqual(requestedUrls, []);
});

test('getAgentSourceKind distinguishes Demo, Local, and External agents', () => {
  assert.equal(
    getAgentSourceKind({ listingType: 'demo', origin: 'example.com' }),
    'Demo'
  );
  assert.equal(
    getAgentSourceKind({
      listingType: 'published',
      origin: '127.0.0.1:8080',
      agenticWeb: {
        networkName: 'local_net',
        networkUrl: 'http://127.0.0.1:8080/local_net',
        manifestUrl: 'http://127.0.0.1:8080/agent-manifest.json',
        hoconUrl: 'http://127.0.0.1:8080/local_net.json',
        frontMan: 'front',
        peerPolicyMode: 'closed',
        allowedPeers: [],
        actionToolNames: [],
        sampleQueries: [],
        fetchedAt: '',
      },
    }),
    'Local'
  );
  assert.equal(
    getAgentSourceKind({
      listingType: 'published',
      origin: 'partner.example',
      agenticWeb: {
        networkName: 'ext_net',
        networkUrl: 'https://partner.example/ext_net',
        manifestUrl: 'https://partner.example/agent-manifest.json',
        hoconUrl: 'https://partner.example/ext_net.json',
        frontMan: 'front',
        peerPolicyMode: 'closed',
        allowedPeers: [],
        actionToolNames: [],
        sampleQueries: [],
        fetchedAt: '',
      },
    }),
    'External'
  );
});

test('verifyAgentConnection succeeds only when manifest and front agent are reachable and valid', async (t) => {
  const manifestUrl = 'https://agents.example/agent-manifest.json';
  const hoconUrl = 'https://agents.example/research.json';
  installArtifactFetch(t, {
    [manifestUrl]: {
      networks: [{ name: 'research', front_man: 'research_assistant', hocon: './research.json' }],
    },
    [hoconUrl]: {
      tools: [{ name: 'research_assistant', function: { description: 'Research' } }],
    },
  });

  const result = await verifyAgentConnection({
    id: 'oaw-agents-example-research',
    name: 'Research',
    provider: 'Example',
    origin: 'agents.example',
    listingType: 'published',
    category: 'Research',
    icon: 'compass',
    shortTagline: '',
    whatItDoes: '',
    capabilities: [],
    infoNeeded: '',
    resultProvided: '',
    fullDescription: '',
    samplePrompt: '',
    featuredOnHome: false,
    pricingLabel: 'BYOK',
    connected: false,
    paused: false,
    lastUsed: null,
    permissions: [],
    agenticWeb: {
      networkName: 'research',
      networkUrl: 'https://agents.example/research',
      manifestUrl,
      hoconUrl,
      frontMan: 'research_assistant',
      peerPolicyMode: 'closed',
      allowedPeers: [],
      actionToolNames: [],
      sampleQueries: [],
      fetchedAt: '',
    },
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.frontMan, 'research_assistant');
  assert.ok(result.latencyMs >= 0);
});

test('verifyAgentConnection rejects demo agents and fails on unreachable manifests', async (t) => {
  installArtifactFetch(t, {});

  const demoResult = await verifyAgentConnection({
    id: 'demo-1',
    name: 'Demo',
    provider: 'Demo',
    origin: 'demo.example',
    listingType: 'demo',
    category: 'Research',
    icon: 'compass',
    shortTagline: '',
    whatItDoes: '',
    capabilities: [],
    infoNeeded: '',
    resultProvided: '',
    fullDescription: '',
    samplePrompt: '',
    featuredOnHome: false,
    pricingLabel: 'Demo',
    connected: false,
    paused: false,
    lastUsed: null,
    permissions: [],
  });
  assert.equal(demoResult.ok, false);
  if (demoResult.ok) return;
  assert.equal(demoResult.code, 'NOT_PUBLISHED');

  const missingResult = await verifyAgentConnection({
    id: 'oaw-missing',
    name: 'Missing',
    provider: 'Missing',
    origin: 'missing.example',
    listingType: 'published',
    category: 'Research',
    icon: 'compass',
    shortTagline: '',
    whatItDoes: '',
    capabilities: [],
    infoNeeded: '',
    resultProvided: '',
    fullDescription: '',
    samplePrompt: '',
    featuredOnHome: false,
    pricingLabel: 'BYOK',
    connected: false,
    paused: false,
    lastUsed: null,
    permissions: [],
    agenticWeb: {
      networkName: 'missing',
      networkUrl: 'https://missing.example/missing',
      manifestUrl: 'https://missing.example/agent-manifest.json',
      hoconUrl: 'https://missing.example/missing.json',
      frontMan: 'front',
      peerPolicyMode: 'closed',
      allowedPeers: [],
      actionToolNames: [],
      sampleQueries: [],
      fetchedAt: '',
    },
  });
  assert.equal(missingResult.ok, false);
  if (missingResult.ok) return;
  assert.equal(missingResult.code, 'UNREACHABLE');
});

test('verifyAgentConnection handles timeout, invalid manifest, and consent rejection', async (t) => {
  const sampleAgent = {
    id: 'oaw-agents-example-test',
    name: 'Test',
    provider: 'Example',
    origin: 'agents.example',
    listingType: 'published' as const,
    category: 'Research' as const,
    icon: 'compass' as const,
    shortTagline: '',
    whatItDoes: '',
    capabilities: [],
    infoNeeded: '',
    resultProvided: '',
    fullDescription: '',
    samplePrompt: '',
    featuredOnHome: false,
    pricingLabel: 'BYOK',
    connected: false,
    paused: false,
    lastUsed: null,
    permissions: [],
    agenticWeb: {
      networkName: 'test_net',
      networkUrl: 'https://agents.example/test_net',
      manifestUrl: 'https://agents.example/agent-manifest.json',
      hoconUrl: 'https://agents.example/test_net.json',
      frontMan: 'front_agent',
      peerPolicyMode: 'closed',
      allowedPeers: [],
      actionToolNames: [],
      sampleQueries: [],
      fetchedAt: '',
    },
  };

  // 1. User rejects consent
  const denied = await verifyAgentConnection(sampleAgent, async () => false);
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.code, 'DENIED');

  // 2. Timeout (AbortError)
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => {
    const err = new Error('The operation was aborted.');
    err.name = 'AbortError';
    throw err;
  };
  const timedOut = await verifyAgentConnection(sampleAgent, async () => true, 50);
  assert.equal(timedOut.ok, false);
  if (!timedOut.ok) assert.equal(timedOut.code, 'TIMEOUT');

  // 3. Invalid manifest (missing declared front agent in network file)
  installArtifactFetch(t, {
    'https://agents.example/agent-manifest.json': {
      networks: [{ name: 'test_net', front_man: 'front_agent', hocon: './test_net.json' }],
    },
    'https://agents.example/test_net.json': {
      tools: [{ name: 'different_agent' }],
    },
  });
  const invalid = await verifyAgentConnection(sampleAgent);
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, 'INVALID_MANIFEST');
});
