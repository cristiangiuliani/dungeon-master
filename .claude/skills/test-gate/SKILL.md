---
name: test-gate
description: Run every project check (typecheck, lint, tests, build) with one command and act on the result. Continue only if all pass; on any failure stop and ask the user what to do. Use when the user asks to run the checks, before considering a task done, or when the commit hook blocks a commit.
---

# Test gate

`npm run check` (`scripts/check.sh`) runs typecheck, lint, tests and build, removes `dist/`, and prints one line when all pass (`ok: types, lint, N tests, build`) or, when one fails, `FAILED: npm run <check>` with the tail of its output.

**Before a commit** do not run it yourself: the project hook (`.claude/hooks/check-before-commit.sh`) runs the same script on every `git commit` and blocks the commit on failure. Just commit; if the hook blocks it, go to step 3 with the output the hook returned.

## Steps

1. Run `npm run -s check` from the repo root (timeout of at least 5 minutes).
2. **All pass**: say so in one line in Italian (for example "Controlli superati: tipi, lint, N test, build") and go on with the task that called this skill.
3. **A check fails**:
   - Stop at once: do not commit, push, or run the remaining steps of the calling task.
   - Do not fix anything yet, and never skip, disable or weaken a test to make it pass.
   - Report in Italian: which check failed, the relevant part of the output (failing test names, error messages with `file:line`), and a short guess at the cause.
   - Ask what to do, with numbered options, for example:
     1. correggo l'errore e rilancio i controlli;
     2. lascio stare il commit per ora;
     3. altro (dimmi tu).
   - Wait for the user's answer.
