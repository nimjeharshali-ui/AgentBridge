// Registers AgentBridge's local read-only actions with the official Open Agentic Web runtime.
// Loaded through agent-manifest.json "actions.module".
// Only non-secret display facts from the running AgentBridge workspace are returned.

function readWorkspaceInfo() {
  const snapshot =
    typeof window !== 'undefined' && window.__AGENTBRIDGE_WORKSPACE_STATE__
      ? window.__AGENTBRIDGE_WORKSPACE_STATE__
      : null;

  if (!snapshot) {
    return {
      ok: true,
      app: 'AgentBridge',
      note: 'Workspace summary is not available in this context.',
      demoAgents: 0,
      publishedAgents: [],
      connectedAgents: 0,
      taskCount: 0,
    };
  }

  return {
    ok: true,
    app: 'AgentBridge',
    origin: window.location.origin,
    currentPage: snapshot.currentPage ?? 'tasks',
    demoAgentsCount: snapshot.demoAgentsCount ?? 0,
    publishedAgentsCount: Array.isArray(snapshot.publishedAgents)
      ? snapshot.publishedAgents.length
      : 0,
    publishedAgents: Array.isArray(snapshot.publishedAgents)
      ? snapshot.publishedAgents
      : [],
    connectedAgentsCount: snapshot.connectedAgentsCount ?? 0,
    taskCount: snapshot.taskCount ?? 0,
    pendingPermissionRequestsCount: snapshot.pendingPermissionRequestsCount ?? 0,
    note: 'Demo agents are local sample profiles. Published agents were verified from real Open Agentic Web manifests.',
  };
}

export function registerActions(actions) {
  actions.register({
    name: 'get_workspace_info',
    description:
      'Read a non-secret summary of the visitor\'s current AgentBridge workspace: counts of demo agents, real published Open Agentic Web agents discovered, connected agents, tasks, and pending permission requests. Does not expose API keys, emails, or passwords.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    execute: readWorkspaceInfo,
  });
}
