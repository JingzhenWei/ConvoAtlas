import { randomUUID, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import { z } from "zod";
import { configureOAuth, discoveryPath, scope } from "./auth.js";
import { configureDeepSeek } from "./deepseek.js";
import { APP_VERSION } from "./domain.js";
import { createMcp } from "./mcp.js";
import { createRateLimiter, securityHeaders } from "./security.js";
import { AtlasStore } from "./store.js";

export function createAtlasApp(env: NodeJS.ProcessEnv = process.env) {
  const host = env.HOST ?? "127.0.0.1";
  const configured = z.record(z.string().min(1), z.string().min(24)).parse(JSON.parse(env.ATLAS_OWNER_TOKENS || "{}"));
  const credentials = Object.entries(configured);
  const oauth = configureOAuth(env);

  if (oauth && credentials.length) throw new Error("Choose OAuth or private agent tokens for this process.");
  if (new Set(Object.values(configured)).size !== credentials.length) {
    throw new Error("Each owner must have a separate token.");
  }

  const sandbox = env.ATLAS_SYNTHETIC_DEMO === "1";
  const deepSeek = sandbox ? undefined : configureDeepSeek(env);
  if (sandbox && (credentials.length || oauth)) {
    throw new Error("Run a synthetic demo with a separate unauthenticated process.");
  }
  if (host !== "127.0.0.1" && host !== "localhost" && !credentials.length && !oauth) {
    throw new Error("Configure authentication before binding a non-loopback address.");
  }

  const store = new AtlasStore(sandbox ? ":memory:" : (env.ATLAS_DB ?? "data/convoatlas.sqlite"));
  const trustedOrigins = (env.ATLAS_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const trustedHostnames = trustedOrigins
    .map((origin) => {
      try {
        return new URL(origin).hostname;
      } catch {
        return "";
      }
    })
    .filter(Boolean);

  const app = createMcpExpressApp({
    host,
    allowedHosts: [
      "localhost",
      "127.0.0.1",
      host,
      ...trustedHostnames,
      ...(oauth ? [new URL(oauth.origin).hostname] : []),
    ],
  });

  const development = (host === "127.0.0.1" || host === "localhost") && !credentials.length && !oauth;
  const startedAt = Date.now();
  const rateLimitMax = Number(env.ATLAS_RATE_LIMIT_MAX ?? 120);
  const rateLimitWindowMs = Number(env.ATLAS_RATE_LIMIT_WINDOW_MS ?? 60_000);
  const challengeToken = env.ATLAS_OPENAI_CHALLENGE_TOKEN?.trim();

  app.use(securityHeaders(development));

  if (development) {
    app.get("/", (_req, res) => res.sendFile(fileURLToPath(new URL("../preview/host.html", import.meta.url))));
  }

  app.get("/healthz", (_req, res) =>
    res.json({
      status: "ok",
      version: APP_VERSION,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    }),
  );

  if (challengeToken) {
    app.get("/.well-known/openai-apps-challenge", (_req, res) => {
      res.type("text/plain").send(challengeToken);
    });
  }

  if (oauth) app.get(discoveryPath, (_req, res) => res.json(oauth.metadata));

  // Use our own ID so proxied caller-controlled headers never reach diagnostics.
  app.use("/mcp", (req, res, next) => {
    const requestId = randomUUID();
    res.set({ "Cache-Control": "no-store", "X-ConvoAtlas-Request-Id": requestId });
    if (env.ATLAS_MCP_DIAGNOSTICS === "1") {
      res.once("finish", () => {
        const retryAfter = res.get("Retry-After");
        console.info(JSON.stringify({
          event: "atlas.mcp.response",
          timestamp: new Date().toISOString(),
          requestId,
          method: req.method,
          status: res.statusCode,
          ...(retryAfter ? { retryAfterSeconds: Number(retryAfter) } : {}),
        }));
      });
    }
    next();
  });
  app.use("/mcp", createRateLimiter({ windowMs: rateLimitWindowMs, max: rateLimitMax }));

  app.all("/mcp", async (req, res) => {
    const origin = req.get("origin");
    const requestHost = req.get("host");
    const allowedOrigins = new Set([
      ...(requestHost ? [`http://${requestHost}`, `https://${requestHost}`] : []),
      ...(oauth ? [oauth.origin] : []),
      ...trustedOrigins,
    ]);
    if (origin && !allowedOrigins.has(origin)) {
      res.sendStatus(403);
      return;
    }

    const header = Buffer.from(req.get("authorization") ?? "");
    const owner = oauth
      ? await oauth.owner(req.get("authorization"))
      : credentials.length
        ? credentials.find(([, token]) => {
            const expected = Buffer.from("Bearer " + token);
            return header.length === expected.length && timingSafeEqual(header, expected);
          })?.[0]
        : development || sandbox
          ? "local"
          : undefined;

    if (!owner) {
      res.set("WWW-Authenticate", oauth?.challenge ?? "Bearer").status(401).json({ error: "Authentication required" });
      return;
    }

    if (!["POST", "GET", "DELETE"].includes(req.method)) {
      res.set("Allow", "POST, GET, DELETE").sendStatus(405);
      return;
    }

    const server = createMcp(store, owner, oauth ? { scope, origin: oauth.origin } : undefined, deepSeek);
    const transport = new NodeStreamableHTTPServerTransport({ enableJsonResponse: true });
    res.on("close", () => {
      void transport.close().catch(() => undefined);
      void server.close().catch(() => undefined);
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
      }
    }
  });

  return { app, store, host };
}
