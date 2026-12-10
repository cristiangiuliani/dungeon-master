---
name: test-gate
description: Run every project check (typecheck, lint, tests, build) before a commit. Continue only if all pass; on any failure stop and ask the user what to do. Use before every commit, or when the user asks to run the checks.
---

# Test gate before commit

## Steps

1. Run the checks in this order, from the repo root, each as a separate command so the failing one is clear:
   1. `npm run typecheck`
   2. `npm run lint`
   3. `npm test`
   4. `npm run build`, then remove the `dist/` folder it creates.
2. **All pass**: say so in one line (for example "Controlli superati: tipi, lint, N test, build") and go on with the task that called this skill, such as the commit.
3. **Any check fails**:
   - Stop at once: do not commit, push, or run the remaining steps of the calling task.
   - Do not fix anything yet, and never skip, disable or weaken a test to make it pass.
   - Report in Italian: which check failed, the relevant part of the output (failing test names, error messages with `file:line`), and a short guess at the cause.
   - Ask what to do, with numbered options, for example:
     1. correggo l'errore e rilancio i controlli;
     2. lascio stare il commit per ora;
     3. altro (dimmi tu).
   - Wait for the user's answer.
