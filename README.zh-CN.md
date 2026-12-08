# ConvoAtlas

**把 AI 对话整理成可追踪的主题、决策和下一步。**

ConvoAtlas 是可自托管的 ChatGPT MCP 应用。导入你选择提供的对话，审核带原文引用的主题建议，再用知识图谱、状态和里程碑持续追踪。

![ConvoAtlas 本地预览中的全屏主题图谱，使用合成样例](docs/assets/convoatlas-graph.png)

## 本地试用

需要 Node.js 24 或更高版本。

```bash
git clone https://github.com/JingzhenWei/ConvoAtlas.git
cd ConvoAtlas
npm ci
npm run build
npm start
```

打开 [本地预览](http://127.0.0.1:3001)，点击 **Architecture demo → Save selected topics → Knowledge Graph**。本地规则提取无需模型密钥。要启用 DeepSeek，在启动前为服务设置 `DEEPSEEK_API_KEY`，并在导入时主动选择 **Review with DeepSeek**。这会发送该次导入的消息文本，生成的候选主题仍需审核。[隐私说明](PRIVACY.md)

[接入 ChatGPT](docs/CHATGPT_TEST.md) · [备份与恢复](docs/BACKUP_RESTORE.md) · [贡献指南](CONTRIBUTING.md) · [英文 README](README.md)
