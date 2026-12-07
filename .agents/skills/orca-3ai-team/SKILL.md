---
name: orca-3ai-team
description: >-
  Coordinate a 3-AI engineering team (Antigravity as Coordinator/QA, Claude Code
  as Frontend/UI Engineer, Codex/ChatGPT as Backend/Tests/Reviewer) via Orca
  orchestration and isolated Git worktrees. Use when the user asks to run the
  3-AI team, split work across Claude and Codex via Orca, or orchestrate a
  multi-agent project workflow in Orca.
---

# Orca 3-AI Team Orchestration

Use this runbook whenever the user wants **Antigravity + Claude Code + Codex (ChatGPT)** to collaborate on a project through **Orca**.

## Role Assignment

- **Antigravity (Coordinator / Architect / QA):** Owns `docs/SPEC.md`, `docs/API_CONTRACT.md`, `AGENTS.md`, `CLAUDE.md`, Orca Run lifecycle, merging branches, and real-browser E2E verification.
- **Claude Code (`--agent claude`):** Owns `frontend/` (UI/UX, components, animations, client integration).
- **Codex / ChatGPT (`--agent codex`):** Owns `backend/` and `tests/` (APIs, database, business logic, automated tests, and cross-reviewing Claude's diff).

## 4-Phase Supervised Workflow

### Phase 1: Contract & Run Setup
1. Verify Orca runtime is ready:
   `orca status --json`
2. Ensure `docs/SPEC.md` and `docs/API_CONTRACT.md` define clear acceptance criteria, endpoints, and schemas, and are committed to the base branch so every worktree inherits them.
3. Find the target repo selector via `orca repo list --json`.
4. Create an orchestration Run:
   `orca orchestration run-create --objective "<clear goal>" --json`

### Phase 2: Parallel Execution (Wave 1)
Launch independent workers in isolated worktrees using the `run_id` from Phase 1:

```powershell
orca orchestration worker-start --run <run_id> --repo <repo_selector> --worktree new-top-level --name feat-frontend --agent claude --task-title "Frontend implementation" --spec "Read AGENTS.md, docs/SPEC.md, docs/API_CONTRACT.md. Only modify frontend/. Implement the UI and connect to the documented API. Run build/lint before reporting worker_done." --json

orca orchestration worker-start --run <run_id> --repo <repo_selector> --worktree new-top-level --name feat-backend --agent codex --task-title "Backend & tests" --spec "Read AGENTS.md, docs/SPEC.md, docs/API_CONTRACT.md. Only modify backend/ and tests/. Implement the API and automated tests. Verify all tests pass before reporting worker_done." --json
```

Monitor the coordinator mailbox until all dispatches settle:
```powershell
orca orchestration check --run <run_id> --wait --types "worker_done,escalation,question" --timeout-ms 300000 --json
```
- Answer worker `question` messages with `orca orchestration reply --id <msg_id> --body "<answer>" --json`.
- Acknowledge each processed delivery with `orca orchestration check --run <run_id> --ack <delivery_id> --json`.
- If a high-impact product/cost decision arises, pause and ask the user.

### Phase 3: Cross-Review & Integration QA (Wave 2)
1. Optionally dispatch a short review task to `--agent codex` (reviewing Claude's branch diff for security/edge-cases/contract drift).
2. Merge both worker branches into the integration branch, resolve any conflicts against `docs/API_CONTRACT.md`, run build/tests, and verify UI flows in a real browser.
3. If bugs are found, send targeted fix tasks back to the owning worker.

### Phase 4: Cleanup & Final Report
1. Release settled worker terminals:
   `orca orchestration worker-release --dispatch <dispatch_id> --json`
2. Present a concise final report per Task: outcome, modified files, test/verification evidence, and next steps.
