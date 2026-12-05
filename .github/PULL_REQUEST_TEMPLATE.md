## What and why

<!-- What does this change, and what problem does it solve? -->

## Checklist

- [ ] `npm run lint` and `npm test` pass
- [ ] New statistics are tested against published reference values
- [ ] New charges have tests for guilty, not guilty and (if possible) not proven
- [ ] `node scripts/build-examples.js` re-run if any output changed (commit the diff)
- [ ] Engine changes stay browser-safe (no `node:` imports in `src/` outside `src/node/`)
- [ ] README charge table / CHANGELOG updated if behaviour changed
