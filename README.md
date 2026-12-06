# ConvoAtlas

Your conversations, organized into a living knowledge map.

ConvoAtlas turns transcripts you choose to import into reviewable, source-linked topics. The ChatGPT widget opens inline and can request fullscreen for the dashboard and graph. Agent clients use the same MCP server to search, read, and update the atlas.

## Run locally

Use Node.js 24 or later and npm.

```sh
npm ci
npm run build
npm start
```

Open [the local preview](http://127.0.0.1:3001), choose **Try sample**, and save the reviewed topics. Open an individual topic to see source messages, add a decision, or complete a milestone. The local preview runs the real MCP transport and page-to-host bridge. The default database is `data/convoatlas.sqlite`. Use `ATLAS_DB=:memory:` for an isolated session.

Import a transcript as plain text or JSON. Blank lines delimit plain-text messages and role prefixes such as `User:` are optional. Headings such as `Topic: Release testing` give the local extractor more reliable groups. For semantic grouping of unstructured transcripts, the ChatGPT caller can supply candidate topics with zero-based message indexes. JSON accepts `{"title":"Planning","messages":[{"role":"user","content":"Topic: Release testing"}]}`.

## Connect ChatGPT

See [the private connection and smoke-test runbook](docs/CHATGPT_TEST.md). ChatGPT requires a reachable HTTPS endpoint or an authorized Secure MCP Tunnel. The local MCP preview is useful for development and protocol verification.

Clients with a pre-provisioned credential can use `ATLAS_OWNER_TOKENS`, a JSON object mapping stable owner IDs to distinct secret bearer tokens. Hosted OAuth deployments use `ATLAS_OAUTH_ISSUER`, `ATLAS_OAUTH_JWKS_URI` and `ATLAS_OAUTH_RESOURCE` with a provider that supports ChatGPT's OAuth requirements. Use `atlas:access` as the scope. Configure one authentication mode for each process. See [SECURITY.md](SECURITY.md).

## Check and package

```sh
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:e2e
docker build -t convoatlas .
```

Run the container with authentication configured and a writable volume mounted at `/data`. The container listens on port 3001. Terminate TLS at an authenticated reverse proxy for remote access, or reach the server through a private tunnel.

See the [product requirements](docs/PRD.md), [architecture](docs/ARCHITECTURE.md), [data model](docs/DATA_MODEL.md), and [engineering instructions](AGENTS.md).
