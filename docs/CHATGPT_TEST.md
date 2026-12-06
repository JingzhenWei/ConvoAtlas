# ChatGPT connection and acceptance

## Connect a test workspace

1. Build and start the server. Confirm it responds at `/healthz`.
2. Use a public HTTPS `/mcp` endpoint protected by OAuth, or use [OpenAI Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels). For an isolated tunnel test, set `ATLAS_SYNTHETIC_DEMO=1` and use only the built-in sample. This starts a fresh in-memory database. Tunnel setup requires the workspace association, a tunnel ID, and local runtime credentials. Enter the key through the supported local secure input.
3. In [ChatGPT Plugins](https://chatgpt.com/plugins), select the add control, add a custom MCP server, and choose the matching connection type. Inspect the discovered tools and install the test plugin. See [OpenAI's connection instructions](https://developers.openai.com/plugins/deploy/connect-chatgpt).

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
