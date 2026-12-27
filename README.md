# AgentBridge

AgentBridge is a React, TypeScript, and Vite prototype for the Cognizant Open Agentic Web hackathon. It combines a workspace demo with a browser-based Open Agentic Web runtime.

## Run locally

Prerequisites: Node.js and npm.

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to enable Supabase Auth. These are client-side values; never use a Supabase `service_role` key here. The current Supabase project has email confirmation required; redirect URLs must allow `/verify-email` and `/reset-password`.
3. Set server-only `GEMINI_API_KEY` to enable the publisher-funded Open Agentic Web model router, model-backed task responses, and the Gemini connection test in Settings. The browser calls the same-origin AgentBridge endpoint; the Gemini key is added only by the server and is never included in browser requests or public files. Task prompts are sent only after explicit consent and an authenticated Supabase session. A visitor may still choose the separate Otari BYOK route.
4. Run `npm install`, then `npm run dev`.

To create the workspace tables and user-scoped RLS policies, review and apply `supabase/migrations/20250101000000_create_agentbridge_workspace_rls.sql` through the Supabase SQL Editor (or a trusted migration tool). Applying the migration requires project administrator access; the browser publishable key cannot inspect or install schema.

Useful checks: `npm run lint`, `npm run test`, and `npm run build`.

## Production deployment

Deploy the Node server (not only the static `dist/` folder), using Node.js 22 or newer:

1. Install dependencies with `npm ci`.
2. Set `PORT`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY` in the hosting provider's environment settings, and set server-only `GEMINI_API_KEY` to enable the Gemini-backed Open Agentic Web router and authenticated task-response endpoint. Never configure a Supabase `service_role` key in a `VITE_*` variable.
3. Build with `npm run build` and start with `npm start`.
4. Terminate TLS at the host or a trusted reverse proxy and serve the app and public artifacts over HTTPS. The Node server adds wildcard CORS headers to public agent artifacts; keep auth and task APIs same-origin.
5. Apply the Supabase migration with project-admin access. In Supabase Auth, configure the production site's `/verify-email` and `/reset-password` URLs. Test signup, confirmation, login, logout, recovery, and owner-isolated persistence using two test accounts before the demo.
6. Replace the local-only Tidewhistle URL in `public/agentbridge.hocon` and `public/agent-manifest.json` only after a real HTTPS peer is available and its policy permits your origin. Rebuild the resolved network with the official agentify-website `build_network.mjs`.
7. Check the deployed URL with the official `conformance/check_site.mjs` tool. A localhost result is not proof of public HTTPS readiness.

The official Open Agentic Web Stage 1 checker can be run from its repository:

```shell
node conformance/check_site.mjs https://YOUR-HOST/
```

For local development, use a loopback URL and `--local-site`, without `--scripted-only`, to exercise the real-model check. The publisher-funded route requires `GEMINI_API_KEY` in the AgentBridge server environment; do not put that server key in checker variables, browser storage, or published files. Checker-specific provider keys are only needed when testing a separate BYOK route.

## Demo and live runtime

- The workspace catalog includes explicitly labeled demo agents. The landing-page sample workflow uses local sample results; it does not call those agents or check live prices, availability, or external services.
- Regular tasks are handled by the configured server-side Gemini model after explicit consent. They are model responses, not responses from published agents; no live search or external agent call is enabled. Published capability matches remain informational and unconnected.
- The Open Agentic Web runtime is available from the landing page and the Tasks page. Its default model route is a publisher-funded same-origin proxy to Gemini; the server adds `GEMINI_API_KEY` and the browser never receives that credential. Its public artifacts are in `public/`: `agent-manifest.json`, `agentbridge.network.json` (resolved network), `agentbridge.hocon` (authoring source), `links.json`, and `site-actions.js`.
- The current guesthouse peer reference uses `http://127.0.0.1:8080/tidewhistle_guesthouse` for local development. It is not a publicly reachable peer. A deployed peer requires an HTTPS network URL and matching peer policy/link configuration.
- BYOK profiles are managed by the browser runtime and remain browser-origin scoped. Do not put model credentials in the manifest, network files, or source code.

Signed-in workspace tasks and their steps sync to the owner-scoped Supabase tables after the migration is applied; profiles, connections, permissions, and activity history remain browser-local. The migration defines the table/RLS contract, but it has not been applied or verified against the live project.

The login "Remember me" option controls Supabase session storage: unchecked sessions use tab-scoped `sessionStorage`; checked sessions use browser `localStorage`.
