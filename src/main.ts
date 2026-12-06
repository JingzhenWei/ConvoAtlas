import { timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import { z } from "zod";
import { configureOAuth, discoveryPath, scope } from "./auth.js";
import { createMcp } from "./mcp.js";
import { AtlasStore } from "./store.js";

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
const configured = z.record(z.string().min(1), z.string().min(24)).parse(JSON.parse(process.env.ATLAS_OWNER_TOKENS ?? "{}"));
const credentials = Object.entries(configured);
const oauth = configureOAuth(process.env);
if (oauth && credentials.length) throw new Error("Choose OAuth or private agent tokens for this process.");
if (new Set(Object.values(configured)).size !== credentials.length) throw new Error("Each owner must have a separate token.");
const sandbox = process.env.ATLAS_SYNTHETIC_DEMO === "1";
if (sandbox && (credentials.length || oauth)) throw new Error("Run a synthetic demo with a separate unauthenticated process.");
if (host !== "127.0.0.1" && !credentials.length && !oauth) throw new Error("Configure authentication before binding a non-loopback address.");
const store = new AtlasStore(sandbox ? ":memory:" : (process.env.ATLAS_DB ?? "data/convoatlas.sqlite"));
const app = createMcpExpressApp({
  host,
  allowedHosts: ["localhost", "127.0.0.1", host, ...(oauth ? [new URL(oauth.origin).hostname] : [])],
});
const development = host === "127.0.0.1" && !credentials.length && !oauth;
if (development) {
  app.get("/", (_req, res) => res.sendFile(fileURLToPath(new URL("../preview/host.html", import.meta.url))));
}

app.get("/healthz", (_req, res) => res.json({ status: "ok" }));
if (oauth) app.get(discoveryPath, (_req, res) => res.json(oauth.metadata));
app.all("/mcp", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const origin = req.get("origin");
  if (origin && origin !== `http://${req.get("host")}` && origin !== oauth?.origin) {
    res.sendStatus(403);
    return;
  }
  const header = Buffer.from(req.get("authorization") ?? "");
  const owner = oauth ? await oauth.owner(req.get("authorization")) : credentials.length ? credentials.find(([, token]) => {
    const expected = Buffer.from("Bearer " + token);
    return header.length === expected.length && timingSafeEqual(header, expected);
  })?.[0] : development || sandbox ? "local" : undefined;
  if (!owner) {
    res.set("WWW-Authenticate", oauth?.challenge ?? "Bearer").status(401).json({ error: "Authentication required" });
    return;
  }
  if (!["POST", "GET", "DELETE"].includes(req.method)) {
    res.set("Allow", "POST, GET, DELETE").sendStatus(405);
    return;
  }
  const server = createMcp(store, owner, oauth ? { scope, origin: oauth.origin } : undefined);
  const transport = new NodeStreamableHTTPServerTransport({ enableJsonResponse: true });
  res.on("close", () => {
    void transport.close().catch(() => undefined);
    void server.close().catch(() => undefined);
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch {
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
  }
});

const listener = app.listen(port, host, () => {
  const address = listener.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  console.log(`ConvoAtlas listening at http://${host}:${actualPort}/mcp`);
});
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => listener.close(() => store.close()));
}
