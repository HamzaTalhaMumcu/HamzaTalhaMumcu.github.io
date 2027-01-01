---
name: github-workflow
description: Safely inspect PITLO's GitHub repository and prepare changes without unauthorized commits, pushes, branch/repo deletion, or destructive history operations. Use for repo status, diffs, issues, and PR preparation.
---

# PITLO GitHub Workflow

## Rules

- Read-only inspection is safe: `git status`, `git diff`, `git log`, `git show`, GitHub read-only tools.
- Do not commit, push, force-push, rewrite history, delete branches/repos, or alter production branches without explicit owner instruction/approval.
- Never print tokens, credentials, `.env*` contents, or secrets from git history or config.
- The repository default branch is `main`; remote is `HamzaTalhaMumcu/HamzaTalhaMumcu.github.io`.
- Preserve unrelated user changes and untracked files (`.agents/`, `.vscode/`, `skills-lock.json`, `PITLO_ANALYSIS.md`, `supabase/.temp/*`).
- `.gitignore` protects `.env*` (except `.env.example`) and `supabase/.temp/`.
- In OpenCode, `git push*`, `git reset --hard*`, `git clean*`, and GitHub write MCP tools are denied by `opencode.json`.
- When production-impacting actions are needed, present one clear manual step list and wait for approval.

## Verification

Use `git diff --stat` and `git status --short` to summarize changes; never revert others' work.
