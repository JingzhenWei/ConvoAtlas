# ChatGPT connection and acceptance

## Connect a test workspace

1. Build and start the server. Confirm it responds at `/healthz`.
2. Use a public HTTPS `/mcp` endpoint protected by OAuth, or follow the private tunnel setup below.
3. In [ChatGPT Plugins](https://chatgpt.com/plugins), select the add control, add a custom MCP server, and choose the matching connection type. Inspect the discovered tools and install the test plugin. See [OpenAI's connection instructions](https://developers.openai.com/plugins/deploy/connect-chatgpt).

### Private Windows test setup

Create or select a tunnel in [Platform tunnel settings](https://platform.openai.com/settings/organization/tunnels) and associate it with the ChatGPT workspace that will run the test. The tunnel operator needs Tunnels Read and Use. The organizer needs Tunnels Manage to create or edit the tunnel. Obtain a scoped runtime key and download the [official Windows tunnel client](https://github.com/openai/tunnel-client/releases/latest).

Run an isolated server from the repository in one PowerShell session. Use synthetic transcripts for this test.

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '3002'
$env:ATLAS_SYNTHETIC_DEMO = '1'
npm run build
npm start
```

In a separate, interactive PowerShell session, after placing the verified client on PATH, set up the outbound connection. The runtime key stays in this shell's environment.

```powershell
$env:CONTROL_PLANE_TUNNEL_ID = Read-Host 'Tunnel ID'
$env:CONTROL_PLANE_API_KEY = Read-Host 'Tunnel runtime key' -MaskInput
$env:MCP_SERVER_URL = 'http://127.0.0.1:3002/mcp'
try {
  tunnel-client run --health.listen-addr 127.0.0.1:38082
} finally {
  Remove-Item Env:CONTROL_PLANE_API_KEY -ErrorAction SilentlyContinue
}
```

Confirm `http://127.0.0.1:38082/readyz` responds successfully and the client shows active polling. The client needs outbound HTTPS to the OpenAI control plane. The synthetic server remains loopback-only, uses its own in-memory database, and is independent of the normal local preview on port 3001. Use the same tunnel ID when connecting the workspace's private plugin. [OpenAI Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)

Check `http://127.0.0.1:38082/health/control-plane` for a successful poll before trying ChatGPT. A healthy local listener can report ready while outbound polling fails. If Windows reaches the API through a trusted system proxy and the client reports `network_error`, restart the client with `--control-plane.http-proxy` set to that proxy's URL. This flag keeps local requests to ConvoAtlas on loopback. [Tunnel client proxy configuration](https://github.com/openai/tunnel-client/blob/master/docs/configuration.md#outbound-http-proxy)

## Exercise the connected plugin

Use a fresh test conversation with the plugin selected.

| Action | Expected visible result |
| --- | --- |
| Open ConvoAtlas. | The dashboard renders inline, with the current owner's topics. |
| Review the sample conversation in ConvoAtlas. | Documentation and Release testing appear with their matching source messages. |
| Save both proposed topics in the widget. | Two topic cards appear. |
| Open fullscreen and choose Graph. Select Documentation. | The two topics are linked, and Documentation shows the cited messages. |
| Add a milestone, then mark it done. | Progress changes from 0% to 100%. |
| Choose Completed and confirm. | Topic status changes and history records the transition. |
| Open a new conversation and search for Documentation. | The same saved topic is returned while the server's data is available. |
| Export a backup. | The UI shows JSON, with a download option on hosts that support it. |

Capture tool selection and observed UI responses for each row. Verify the local browser and the ChatGPT host independently. In-memory demo data lasts only while the process is running.
