# ConvoAtlas V0.2.0 Blockers & Constraints

| ID | Area | Description | Impact | Mitigation / Status |
| --- | --- | --- | --- | --- |
| B-01 | Local Docker Runtime | `docker` CLI is not installed on the local Windows workstation (`docker: command not found`). | Cannot run `docker build` / `docker run` locally. | Fix and validate `Dockerfile` + container smoke test directly on GitHub Actions Linux CI runner (`ubuntu-latest`) by pushing `feature/v0.2.0-productization`, and verify `node dist-server/main.js` in production mode locally. |
| B-02 | Live ChatGPT Directory / Public Hosting | No live public cloud hosting credentials or ChatGPT Directory submission token are provisioned in this workspace, and public production deployment requires explicit maintainer approval (`AGENTS.md`). | Cannot publish a live hosted URL or submit to ChatGPT Directory autonomously. | Deliver production-ready `Dockerfile`, `compose.yaml`, OAuth/challenge support, and a complete `docs/launch/CHATGPT_DIRECTORY_CHECKLIST.md` without fabricating any live URL. |
| B-03 | `main` Branch / Public Release | Project policy forbids force-pushing `main` or publishing public releases without owner confirmation. | Final merge to `main` and GitHub Release tag creation await maintainer review. | All work is committed cleanly on `feature/v0.2.0-productization` and verified via CI. |
