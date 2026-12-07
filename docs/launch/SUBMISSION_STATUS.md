# Official plugin submission preparation

Status: **preparing; not uploaded, not submitted, not published**.
Updated: 2026-12-08.

## Confirmed publication choices

- Individual publisher; developer identity verification is not yet complete.
- All available countries/regions (`publication.countries: []`).
- Completely free; no purchases or payments.
- No existing domain, server, or website supplied by the publisher.
- Public submission and publication requested by the owner.

## Prepared assets

- `submission/plugin.draft.json`: listing, release notes, country targeting, and five positive / three negative review cases. This is a preparation document, not an installable plugin package.
- Existing `docs/assets/logo.svg`: source branding; submission requires verified square PNG assets.
- Existing `docs/assets/convoatlas-graph.png`: actual local synthetic preview screenshot, not evidence of the submitted version running inside ChatGPT.
- Existing `PRIVACY.md`: self-hosted/local privacy description. Hosted operation needs actual operator, retention, hosting and optional DeepSeek data practices confirmed before publication.
- Existing `SUPPORT.md`: GitHub support procedure.
- Corrected destructive annotations on tools that can remove decisions, milestones, or relationships.

## Blocking preparation items, in order

1. Complete individual developer verification in the intended OpenAI organization. Never infer the verified name from a GitHub handle.
2. Select an operated HTTPS hosting service with persistent storage and an OAuth provider. The existing private tunnel to a local demo is not a verified public production deployment. Obtain budget/account details before provisioning a paid service.
3. Publish and inspect the website, support, privacy, and service terms pages. Do not treat the software MIT license as hosted service terms. The operator must decide backup retention, deletion/contact procedure, and service terms.
4. Connect the exact release to a dedicated ChatGPT development installation with synthetic reviewer data; record real interactions and host the recording where reviewers can view it. `DEMO_SCRIPT.md` is only a script.
5. Finalize `plugin.json`, verified `mcp.json`, PNG assets, and demo URL in a separate public-upload directory. Preserve private plugin identity and bindings. Do not produce a misleading submission-ready ZIP while the MCP endpoint is absent.
6. Upload to the official portal; verify imported fields, connect the server, run the eight cases against the saved version, and complete scans. The developer must personally complete legal/policy attestations.
7. Submit for review. Publish only the approved release and verify its actual directory status.

## Evidence boundary

The eight natural-language review cases in the draft manifest are **Not run** in the submission portal. Local automated tests are separate engineering evidence. Live DeepSeek integration remains unverified without a runtime key; do not advertise a successful live test. No submission ID or approval has been obtained.

Official flow: https://developers.openai.com/plugins/deploy/submission
