import { spawn } from "node:child_process";
import { once } from "node:events";
import { afterAll, beforeAll, expect, test } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { randomBytes } from "node:crypto";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { verifyAccessToken } from "../src/auth.js";
import type { Draft, View } from "../src/domain.js";

const externalEndpoint = process.env.ATLAS_TEST_ENDPOINT;
const keys = externalEndpoint
  ? { alice: process.env.ATLAS_TEST_ALICE_TOKEN, bob: process.env.ATLAS_TEST_BOB_TOKEN }
  : { alice: randomBytes(24).toString("hex"), bob: randomBytes(24).toString("hex") };
let server: ReturnType<typeof spawn> | undefined;
let endpoint: URL;

beforeAll(async () => {
  if (externalEndpoint) {
    endpoint = new URL(externalEndpoint);
    if (endpoint.protocol !== "http:" || endpoint.hostname !== "127.0.0.1" || endpoint.pathname !== "/mcp") {
      throw new Error("Use an isolated MCP test endpoint on loopback.");
    }
    if (!keys.alice || !keys.bob) throw new Error("Set both test owner tokens for the external fixture.");
    return;
  }
  server = spawn(process.execPath, ["--import", "tsx", "src/main.ts"], {
    env: { ...process.env, HOST: "127.0.0.1", PORT: "0", ATLAS_DB: ":memory:", ATLAS_OWNER_TOKENS: JSON.stringify(keys) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise<void>((resolve, reject) => {
    let output = "";
    let errors = "";
    server?.stderr?.on("data", (data) => { errors += data.toString(); });
    server?.on("error", reject);
    server?.on("exit", () => reject(new Error(errors || "MCP process exited before becoming ready.")));
    server?.stdout?.on("data", (data) => {
      output += data.toString();
      const url = /http:\/\/127\.0\.0\.1:\d+\/mcp/u.exec(output)?.[0];
      if (url) { endpoint = new URL(url); resolve(); }
    });
  });
}, 15_000);

afterAll(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const exit = once(server, "exit");
    server.kill();
    await exit;
  }
});

async function connect(token: string | undefined) {
  if (!token) throw new Error("Missing test owner token.");
  const client = new Client({ name: "ConvoAtlas integration", version: "0.1.0" });
  await client.connect(new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { authorization: "Bearer " + token } },
  }));
  return client;
}

test("authenticates MCP clients and isolates reads, updates, confirmation and deletions", async () => {
  expect((await fetch(endpoint)).status).toBe(401);
  const alice = await connect(keys.alice);
  const bob = await connect(keys.bob);
  try {
    const { tools } = await alice.listTools();
    expect(tools.map(({ name }) => name)).toContain("open_atlas");
    for (const tool of tools) {
      for (const hint of ["readOnlyHint", "destructiveHint", "openWorldHint"] as const) {
        expect(typeof tool.annotations?.[hint], `${tool.name}.${hint}`).toBe("boolean");
      }
    }
    for (const name of ["update_topic", "unlink_topics", "merge_topics", "delete_atlas_data"]) {
      expect(tools.find((tool) => tool.name === name)?.annotations?.destructiveHint).toBe(true);
    }
    const proposal = await alice.callTool({ name: "preview_import", arguments: { format: "sample" } });
    expect(proposal.isError).toBeFalsy();
    const draft = (proposal.structuredContent as { draft: Draft }).draft;
    const confirmation = { draftId: draft.id, choices: [{ index: 0 }, { index: 1 }], confirmed: true };
    expect((await bob.callTool({ name: "confirm_import", arguments: confirmation })).isError).toBe(true);
    const saved = await alice.callTool({ name: "confirm_import", arguments: confirmation });
    expect(saved.isError).toBeFalsy();
    const id = (saved.structuredContent as { view: View }).view.topics[0].id;
    const result = await bob.callTool({ name: "search_topics", arguments: { query: "Documentation" } });
    expect(result.structuredContent).toEqual({ view: { topics: [], relations: [] } });
    expect((await bob.callTool({ name: "read_topic", arguments: { id } })).isError).toBe(true);
    expect((await bob.callTool({ name: "update_topic", arguments: { id, status: "Active" } })).isError).toBe(true);
    expect((await bob.callTool({ name: "delete_atlas_data", arguments: { scope: "topic", id, confirmed: true } })).isError).toBe(true);
    expect((await alice.callTool({ name: "delete_atlas_data", arguments: { scope: "topic", confirmed: true } })).isError).toBe(true);
    expect((await alice.callTool({ name: "read_topic", arguments: { id } })).isError).toBeFalsy();
    expect((await alice.callTool({ name: "delete_atlas_data", arguments: { scope: "topic", id, confirmed: true } })).isError).toBeFalsy();
    expect((await alice.callTool({ name: "read_topic", arguments: { id } })).isError).toBe(true);
  } finally {
    await Promise.all([alice.close(), bob.close()]);
  }
});

test("verifies OAuth token signature, issuer, audience, expiry and scope", async () => {
  const settings = { issuer: "https://issuer.example", jwksUri: "https://issuer.example/keys", resource: "https://atlas.example/mcp" };
  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const key = createLocalJWKSet({ keys: [await exportJWK(publicKey)] });
  const sign = (scope: string, issuer = settings.issuer, audience = settings.resource, expiry = "5m") =>
    new SignJWT({ scope }).setProtectedHeader({ alg: "ES256" }).setSubject("alice")
      .setIssuer(issuer).setAudience(audience).setExpirationTime(expiry).sign(privateKey);
  expect(await verifyAccessToken(await sign("atlas:access"), key, settings)).toBe(JSON.stringify([settings.issuer, "alice"]));
  await expect(verifyAccessToken(await sign("other"), key, settings)).rejects.toThrow("scope");
  await expect(verifyAccessToken(await sign("atlas:access", "https://other.example"), key, settings)).rejects.toThrow("iss");
  await expect(verifyAccessToken(await sign("atlas:access", settings.issuer, "https://other.example/mcp"), key, settings)).rejects.toThrow("aud");
  await expect(verifyAccessToken(await sign("atlas:access", settings.issuer, settings.resource, "1 second ago"), key, settings)).rejects.toThrow("exp");
});
