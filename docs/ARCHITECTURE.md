# Architecture and implementation plan

ChatGPT invokes tools on a remote Streamable HTTP MCP endpoint. A discovery tool advertises a ui:// resource, which serves a self-contained Vite bundle. The React view receives results and calls tools through the MCP Apps bridge. Fullscreen is requested from the host and depends on host capability. A local iframe host exercises the same messages and transport without needing the ChatGPT account.

1. Build tool discovery, resource fetch, and bridge handshake with sample data.
2. Add text and JSON parsing, source-backed extraction, review, and duplicate suggestions.
3. Connect cards and graph to the same topic records and evidence.
4. Persist confirmation and updates transactionally, scope every operation to the authenticated principal, and add owner export and deletion.
5. Run Node integration tests, Playwright browser flows, and a connected ChatGPT smoke test.

ChatGPT connection depends on access to supported plugin controls and network reachability from the service. Local development can verify protocol and UI independently. Treat all imported content as untrusted, keep secrets server-side, and use synthetic data in any externally reachable demo.

References: [OpenAI MCP server](https://developers.openai.com/plugins/build/mcp-server), [ChatGPT UI](https://developers.openai.com/plugins/build/chatgpt-ui), [connection and testing](https://developers.openai.com/plugins/deploy/connect-chatgpt), [MCP Apps React example](https://github.com/modelcontextprotocol/ext-apps/tree/main/examples/basic-server-react).
