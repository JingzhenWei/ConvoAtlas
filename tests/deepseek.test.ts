import { createServer, type Server } from "node:http";
import { vi, expect, test } from "vitest";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createAtlasApp } from "../src/app.js";
import type { Draft } from "../src/domain.js";

test.each([false, true])("DeepSeek consent and source validation with synthetic demo set to %s", async (sandbox) => {
  const realFetch = fetch;
  let index = 0;
  const provider = vi.fn<(request: RequestInit | undefined) => Promise<Response>>().mockImplementation(async () => Response.json({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify({
      topics: [{ title: "Release notes", messageIndexes: [index], conclusion: "Draft the release notes." }],
    }) } }],
  }));
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
    input === "https://api.deepseek.com/chat/completions" ? provider(init) : realFetch(input, init));

  let server: Server | undefined;
  let atlas: ReturnType<typeof createAtlasApp> | undefined;
  const client = new Client({ name: "DeepSeek import test", version: "1.0" });
  try {
    atlas = createAtlasApp({ ATLAS_DB: ":memory:", ATLAS_SYNTHETIC_DEMO: sandbox ? "1" : "0", DEEPSEEK_API_KEY: "fixture-key" });
    server = createServer(atlas.app);
    const listener = server;
    await new Promise<void>((resolve) => listener.listen(0, "127.0.0.1", resolve));
    const address = listener.address();
    if (!address || typeof address === "string") throw new Error("Expected a loopback HTTP listener");
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${address.port}/mcp`)));
    const tool = (await client.listTools()).tools.find(({ name }) => name === "preview_import_with_deepseek");
    if (sandbox) {
      expect(tool).toBeUndefined();
      expect(provider).not.toHaveBeenCalled();
      return;
    }
    expect(tool?.annotations?.openWorldHint).toBe(true);
    const local = { format: "text", input: "Draft the release notes." };
    expect((await client.callTool({ name: "preview_import", arguments: local })).isError).toBeFalsy();
    const call = (confirmDeepSeek: boolean) => client.callTool({
      name: "preview_import_with_deepseek", arguments: { ...local, confirmDeepSeek },
    });
    expect((await call(false)).isError).toBe(true);
    expect(provider).not.toHaveBeenCalled();
    const proposed = await call(true);
    expect(proposed.isError).toBeFalsy();
    const request = provider.mock.calls[0][0];
    expect(request?.redirect).toBe("error");
    const payload = JSON.parse(String(request?.body));
    expect(payload.model).toBe("deepseek-flash");
    expect(payload.response_format).toEqual({ type: "json_object" });
    expect(JSON.parse(payload.messages[1].content)).toEqual([{ index: 0, role: "source", content: "Draft the release notes." }]);
    const { draft } = proposed.structuredContent as { draft: Draft };
    expect(draft.proposals[0]).toMatchObject({ title: "Release notes", messageIndexes: [0] });
    expect(atlas.store.list("local").topics).toEqual([]);
    expect(atlas.store.listDrafts("local")).toHaveLength(2);
    index = 1;
    expect((await call(true)).isError).toBe(true);
    expect(atlas.store.listDrafts("local")).toHaveLength(2);
    expect(provider).toHaveBeenCalledTimes(2);
  } finally {
    await client.close();
    const listener = server;
    if (listener?.listening) await new Promise<void>((resolve) => listener.close(() => resolve()));
    atlas?.store.close();
    vi.unstubAllGlobals();
  }
});
