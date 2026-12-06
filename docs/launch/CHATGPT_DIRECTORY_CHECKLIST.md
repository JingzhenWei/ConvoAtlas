# ChatGPT Official App Directory Submission Checklist

Grounded in OpenAI's documented ChatGPT Apps & MCP submission requirements (checked 2026-12-07).

## 1. Organization & Identity Prerequisites
- [ ] Complete individual or business identity verification in OpenAI organization settings.
- [ ] Confirm caller holds `Apps Management Write` (`api.apps.write`) permissions.
- [ ] Decide hosted public domain and TLS termination architecture (public HTTPS `/mcp` endpoint required; loopback/local URLs are not accepted for directory listings).

## 2. Server & Authentication Readiness
- [x] Streamable HTTP MCP endpoint at `/mcp` with standard `tools/list`, `resources/read`, and `tools/call`.
- [x] MCP Apps UI resource (`ui://convoatlas/atlas-v1.html`, MIME `text/html;profile=mcp-app`) with strict CSP (`connectDomains: []`, `resourceDomains: []`).
- [x] Graceful non-UI text/structuredContent fallback on every tool.
- [x] OAuth 2.0 resource metadata (`/.well-known/oauth-protected-resource/mcp`) and JWT verification (`atlas:access` scope).
- [x] Domain ownership challenge endpoint (`GET /.well-known/openai-apps-challenge` via `ATLAS_OPENAI_CHALLENGE_TOKEN`).
- [ ] Provision live HTTPS deployment + OAuth identity provider + dedicated reviewer demo credentials pre-populated with synthetic sample data (no inaccessible 2FA).

## 3. Submission Assets & Test Evidence
- [x] Privacy Policy (`PRIVACY.md`) and Security Policy (`SECURITY.md`) ready to host/link.
- [x] Positive & negative test plan documented (`docs/CHATGPT_TEST.md`, automated `tests/mcp.test.ts`, `tests/security.test.ts`, `tests/atlas.spec.ts`).
- [ ] Record 1–3 minute live walkthrough video demonstrating inline & fullscreen ChatGPT UI behavior.
- [ ] Complete live ChatGPT acceptance matrix (`docs/CHATGPT_TEST.md`) and attach observed screenshots/evidence.
