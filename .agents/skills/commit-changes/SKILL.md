---
name: commit-changes
description: Group pending changes semantically and commit them with Conventional Commit messages, across one or more repositories, targeting the correct branch. Use when the user wants changes committed cleanly without hand-crafting messages.
---

# Semantic Commits

You own the commit run end to end: inventory changes, group them semantically, write Conventional Commit messages, and execute the commits.

## Ground truth

**Conventional Commits:** `<type>(<scope>): <subject>`, optional body, footers; `!` + `BREAKING CHANGE:` for breaking. Types: `feat fix docs style refactor perf test build ci chore revert`. Subject imperative, lowercase, no period, ≤72 chars. Body wraps at 72 and explains *why*.

**Grouping:** one logical change per commit; keep atomic changes (code + tests + docs) together, split across types and scopes; no catch-all "misc"/"wip" when a cleaner split exists; renames travel with their content change.

**Multi-repo:** detect via root `.git`, nested `.git`, `.gitmodules`, or workspace manifests. Tag each group with its repo and target branch; never switch branches or push unless asked.

**Safety:** no `--no-verify`, no force, no history rewriting, no branch deletion, no pushes by default. Stop on merge conflicts or ambiguous targets.

## Workflow

1. **Inventory.** Per repo: `git status --porcelain=v2`, `git diff`, `git diff --cached`, untracked files, submodules. Note the current branch.
2. **Group.** Assign every change (staged, unstaged, untracked-not-ignored) to exactly one commit, one logical change each. If a target branch or split is genuinely ambiguous, ask before committing.
3. **Write messages.** Draft the Conventional Commit message for each group from the actual diff, not the filename.
4. **Commit.** `git add -- <paths>` per group, commit the message, capture the SHA. No amend, rebase, or push. Re-check `git status` per repo until clean.

## Handoff

Per repo: branch, ordered commits with SHA, type/scope, and files. Note any excluded or residual paths, unpushed commits, groupings worth squashing, and any decision still needed from the user.
