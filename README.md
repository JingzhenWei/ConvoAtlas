# ConvoAtlas

**Turn AI conversations into a map of what you decided, what is still open, and what comes next.**

ConvoAtlas is a self-hosted MCP app for ChatGPT. Import a transcript, review source-linked topic proposals, and track work across conversations with decisions, milestones, and a searchable knowledge graph.

[Quickstart](#quickstart) · [Connect to ChatGPT](docs/CHATGPT_TEST.md) · [中文说明](README.zh-CN.md)

![ConvoAtlas fullscreen knowledge graph in the local MCP preview, using synthetic project data](docs/assets/convoatlas-graph.png)

*Fullscreen graph captured from the local MCP preview with synthetic transcripts.*

## What you can do

| Workflow | What ConvoAtlas does |
| --- | --- |
| Recover context | Import text or JSON, review topic proposals, and open the original message excerpts behind a topic. |
| Reuse existing topics | Find potential duplicates and choose how to link or merge them. |
| Track progress | Record decisions and milestones, update status, and see progress from completed milestones. |
| Explore related work | Pan, zoom, and filter the interactive graph, or open a topic and inspect its linked context. |
| Keep your data portable | Search SQLite-backed topics, export versioned JSON, and restore or delete an owner’s data. |

## Quickstart

Requires Node.js 24 or later.

```bash
git clone https://github.com/JingzhenWei/ConvoAtlas.git
cd ConvoAtlas
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:3001](http://127.0.0.1:3001), select **Architecture demo**, then **Save selected topics → Knowledge Graph**. The local preview uses the same MCP transport and widget bridge as the ChatGPT integration.

The default database is `data/convoatlas.sqlite`. Local extraction works without a model API key. To enable optional DeepSeek topic proposals, configure `DEEPSEEK_API_KEY` in the server environment before startup. `ATLAS_DEEPSEEK_MODEL` defaults to `deepseek-flash`. **Review with DeepSeek** sends the supplied transcript's messages to DeepSeek and returns a draft for approval. See [privacy details](PRIVACY.md) and the [DeepSeek API docs](https://api-docs.deepseek.com/).

## Connect to ChatGPT

Follow the [private connection and smoke-test runbook](docs/CHATGPT_TEST.md) for Secure MCP Tunnel or an HTTPS endpoint protected by OAuth. The app uses inline and fullscreen MCP views. Agents can also use the [MCP tools](docs/ARCHITECTURE.md) to search and update topics.

Self-hosting options and operational details are covered in [security](SECURITY.md), [backup and restore](docs/BACKUP_RESTORE.md), and [troubleshooting](docs/TROUBLESHOOTING.md). The source is [MIT licensed](LICENSE).

## Contribute

Report reproducible issues through [GitHub Issues](https://github.com/JingzhenWei/ConvoAtlas/issues), using synthetic transcripts. See the [contributor guide](CONTRIBUTING.md) for local checks and workflow.
