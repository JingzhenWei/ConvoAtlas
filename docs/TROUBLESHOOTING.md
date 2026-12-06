# Troubleshooting Guide

## 1. Local Startup & Node Version
- **Requirement:** Node.js `>= 24` (`node -v`).
- **PowerShell script policy (`npm.ps1 cannot be loaded`):** On Windows PowerShell with `Restricted` execution policy, run `npm.cmd run build` or `cmd /c "npm start"` instead of `npm`.
- **Missing widget or blank card:** Run `npm run build` before `npm start`. The v0.2 MCP server reads its single-file bundle from `dist/v2/index.html`. Refresh the tool metadata after switching the ChatGPT connection to a new version.

## 2. Authentication & Startup Errors
- **`Configure authentication before binding a non-loopback address`:** When `HOST=0.0.0.0`, you must configure either `ATLAS_OWNER_TOKENS` (JSON map with tokens `>= 24` chars) or all three `ATLAS_OAUTH_*` variables.
- **`Choose OAuth or private agent tokens for this process`:** Do not set `ATLAS_OWNER_TOKENS` and `ATLAS_OAUTH_*` simultaneously.
- **`401 Authentication required`:** Verify `Authorization: Bearer <token>` matches an entry in `ATLAS_OWNER_TOKENS`, or verify your OAuth token includes `scope: "atlas:access"` and `aud` matching `ATLAS_OAUTH_RESOURCE`.
- **`403 Forbidden` on `/mcp`:** Check the `Host` and `Origin` headers. If running behind a reverse proxy on a custom domain, set `ATLAS_TRUSTED_ORIGINS=https://your-domain.example`.
- **`429 Rate limit exceeded`:** Wait for the `Retry-After` interval or adjust `ATLAS_RATE_LIMIT_MAX` and `ATLAS_RATE_LIMIT_WINDOW_MS`.

## 3. Playwright E2E Issues
- **`Executable doesn't exist`:** Run `npx playwright install chromium` once before `npm run test:e2e`.

## 4. Docker & ChatGPT Tunnel Issues
- **Container starts but `/data` fails to open:** Ensure the mounted volume is writable by UID `1000` (`node` user inside the image).
- **OpenAI Secure MCP Tunnel reports `network_error`:** Check `http://127.0.0.1:38082/health/control-plane`. If your workstation uses an outbound HTTP proxy, pass `--control-plane.http-proxy <proxy-url>` to `tunnel-client`.
- **ChatGPT says completion failed:** Setting a topic to `Completed` intentionally requires `confirmCompletion: true` (or confirming in the UI dialog).
