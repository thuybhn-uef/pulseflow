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

- **Claude Code (`--agent claude`):** **Lead Planner (Phase 1)** — designs the feature plan, data/API proposal, modular file split, and business acceptance cases before coding starts; also owns `frontend/` implementation and participates in rotating business-logic audits.
- **Codex / ChatGPT (`--agent codex`):** Owns `backend/` and `tests/` (APIs, database, business logic, automated tests) and participates in rotating business-logic audits (producing edge-case scenarios & contract tests against UI/other workers' code).
- **Antigravity (Coordinator / Integrator / QA):** Finalizes `docs/API_CONTRACT.md` & `docs/SPEC.md` from Claude's plan, orchestrates Orca Runs, merges branches, runs production builds/tests, participates in rotating business-logic audits, and verifies flows end-to-end.

## 4-Phase Supervised Workflow (Plan → Code → Rotating Business Audit → Ship)

### Phase 1: Claude Planning & Contract Lock
1. Verify Orca runtime is ready:
   `orca status --json`
2. Dispatch a read-only planning task to `--agent claude` first so **Claude authors the implementation plan** (business goals, schema/API deltas, modular file map `<= 450` lines/file, risks, and business verification scenarios).
3. Review Claude's plan with the user (when high-impact), then lock the agreed contract into `docs/API_CONTRACT.md` (and `docs/SPEC.md`) and commit/push to `origin/main` so all worktrees inherit it.
4. Ensure a dedicated coordinator handle exists on the base worktree (`orca terminal create ...`) and create an orchestration Run (`orca orchestration run-create --from <coord_handle> --objective "<goal>" --json`).

### Phase 2: Parallel Execution (Wave 1)
Launch independent workers in isolated worktrees using `<run_id>` and `--from <coord_handle>` from Phase 1:

```powershell
orca orchestration worker-start --run <run_id> --from <coord_handle> --repo id:<repo_id> --worktree new-top-level --name feat-frontend --agent claude --task-title "Frontend implementation" --spec "Read AGENTS.md, docs/SPEC.md, docs/API_CONTRACT.md. Only modify frontend/. Implement the UI and connect to the documented API. Run build/lint before reporting worker_done." --json

orca orchestration worker-start --run <run_id> --from <coord_handle> --repo id:<repo_id> --worktree new-top-level --name feat-backend --agent codex --task-title "Backend & tests" --spec "Read AGENTS.md, docs/SPEC.md, docs/API_CONTRACT.md. Only modify backend/ and tests/. Implement the API and automated tests. Verify all tests pass before reporting worker_done." --json
```

If a brand-new repo or CLI version stops at `agent_readiness` (`agent-trust-workspace` or `agent-update-prompt`), ask the user to confirm the one-time prompt directly in Orca Desktop, then retry the failed task with `--retry-of <dispatch_id> --task <task_id>`.

Monitor the coordinator mailbox until all dispatches settle:
```powershell
orca orchestration check --run <run_id> --terminal <coord_handle> --wait --types "worker_done,escalation,question" --timeout-ms 300000 --json
```
- Answer worker `question` messages with `orca orchestration reply --from <coord_handle> --id <msg_id> --body "<answer>" --json`.
- Acknowledge each processed delivery with `orca orchestration check --run <run_id> --terminal <coord_handle> --ack <delivery_id> --json`.
- If a high-impact product/cost decision arises, pause and ask the user.

### Phase 3: Rotating Business-Logic Audit & Integration QA (Wave 2 — Mandatory)
1. **No AI self-certifies its own code.** Rotate business-scenario audits across agents before shipping:
   - Dispatch `--agent claude` (or Antigravity) to generate real-world business scenarios, edge-cases, and security/data checks against **Codex's** backend branch.
   - Dispatch `--agent codex` to generate business edge-case & API contract checks against **Claude's** frontend branch.
2. Send any bugs/gaps discovered during the rotating audit back to the owning worker to fix and re-verify.
3. Merge verified branches into `main`, run full backend tests + production frontend build, and verify flows end-to-end.

### Phase 4: Cleanup & Final Report
1. Release settled worker terminals:
   `orca orchestration worker-release --dispatch <dispatch_id> --json`
2. Present a concise final report per Task: outcome, modified files, test/verification evidence, and next steps.
