# Engineering decisions

- Use MCP Apps bridge APIs for tool calls and display mode.
- Start with an explicit, deterministic extraction path that can be verified without model credentials. Let ChatGPT supply structured candidates grounded in transcript messages when available.
- Evaluate remote hosted authorization and distribution separately from the private dev connection. Production publication requires approval.
- Accept operator-issued tokens for trusted agents and scoped JWT access tokens from an external OAuth provider for hosted ChatGPT connections. Keep local single-owner mode loopback-only.
- Use MIT for the initial public release preparation. Keep release and publication separate from local Git history.
