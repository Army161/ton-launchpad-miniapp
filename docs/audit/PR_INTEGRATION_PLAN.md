# PR integration plan

Written 2026-12-11 against `clawdbot-permanent` at `11da46b`. Every "clean" or "conflict" below comes from a local test merge of the PR heads listed, done in a throwaway worktree in the order shown. CI results are the "Lint, test, build" check on each PR's head commit, read from GitHub on 2026-12-11. Nothing was merged or deployed.

Merging into `clawdbot-permanent` deploys the app to production through the Vercel workflow. No PR here changes a contract that is already on mainnet: contract code is fixed per token, so contract changes take effect only through a new factory deploy (see the last section).

## Open PRs

| PR | Head | What it changes | CI | Deploys app on merge | Needs new factory |
|---|---|---|---|---|---|
| #21 | `5f7f090` | Security headers in `vercel.json`, factory deploy page fixes, SECURITY #32–#37 | pass | yes | no |
| #18 | `24e24cf` | Dependabot: `cross-spawn` 7.1.2, `react-router` patch (lockfiles only) | pass | yes | no |
| #24 | `69f1d74` | Per-trade confirmation, pending trades kept across reloads and tabs, referral links, STON.fi link only once a pool is open, creator-link warning, SECURITY #40–#45 | pass | yes | no |
| #15 | `0cecde0` | Docs only: image generator go-live and first mainnet launch records | pass | yes (docs) | no |
| #13 | `3d85c98` | `rehearse:fork-refund` script for a refused graduation, plus docs | pass | yes (script, docs) | no |
| #20 → #19 | `79dd47a` → `2f82ca3` | Automatic STON.fi graduation (ADR-014) and the "Open the STON.fi pool" button for old tokens; #20 merges the default branch into #19 | #20 pass, #19 not run (conflicts) | yes | **yes** |
| #23 | `ccf173c` | QRECON ExposureOracle contract (testnet), status proxy, v2 spec (ADR-016) | pass | yes | no (separate contract) |
| #22 | `3059b60` | Fee splitter and QRECON burner (ADR-015); stacked on #19 | not on default base | yes | **yes** |

## Conflicts found

Test merge in the recommended order below:

| Step | Result |
|---|---|
| #21 onto base | clean |
| #18 | clean |
| #24 | conflict in `docs/SECURITY.md` only (both add finding rows) |
| #15 | conflict in `docs/STATUS.md` only |
| #13 | clean |
| #20 | conflict in `contracts/scripts/fork-graduation.ts` (from #13) and in `src/data/tokens.ts`, `src/pages/TokenDetail.tsx` (from #24) |
| #23 | conflict in `docs/STATUS.md` only |
| #22 | many conflicts, expected: it is based on #19, not the default branch |

Pairwise checks: #20 conflicts with #13 alone (`fork-graduation.ts`) and with #24 alone (`tokens.ts`, `TokenDetail.tsx`). #23 merges cleanly on the base and conflicts only in `docs/STATUS.md` once #24 is in.

The docs conflicts are both-sides-added rows and dates; they need a refresh of the later PR, not a decision. The code conflicts between #20, #13 and #24 need a real merge, then CI and the contract suite again.

## Recommended order

1. **#21 security headers.** Clean, CI passed, waiting since Dec 4. The enforced CSP is narrow and the full policy is report-only, so it should not break the app. A review of this PR in the main chat has waited on the founder since Dec 8.
2. **#18 dependencies.** Lockfile-only, clean on top of #21, CI passed. Fixes a Windows-only command-injection advisory in `cross-spawn`.
3. **#24 trade confirmation and referrals.** The highest user-facing risk (HIGH finding #40). Needs a docs-only refresh for `SECURITY.md` after #21. Still owed: one small buy, one small sell and one invite link opened from a second account, in Telegram.
4. **#15 launch records.** Docs only; refresh `STATUS.md` after #24.
5. **#13 refusal rehearsal script.** Clean. The fork run itself has never been done; it needs toncenter, tonapi and STON.fi access (run on the founder's PC).
6. **#20, then #19 automatic graduation.** Refresh #20 again against the branch after steps 1–5 (resolve `fork-graduation.ts`, `tokens.ts`, `TokenDetail.tsx`), run the app tests and the contract suite, then merge #20 into #19 and #19 into the default branch. Merging #19 deploys only the app; the contract change is inert until step 7.
7. **New factory deploy, only on the founder's explicit yes.** Should wait for the mint-bounce fix (SECURITY #45), which also needs a new factory, so tokens are not split across three factory versions. Before deploy: run both fork rehearsals (success and refusal) and record the code hashes.
8. **#23 ExposureOracle.** Independent of the launchpad contracts; testnet only. Refresh `STATUS.md`.
9. **#22 buy-and-burn.** Retarget to the default branch after #19, refresh, and hold until the keeper design and a legal review of revenue-funded buybacks are done. It also changes the next factory's treasury, so it decides what step 7 deploys.

## Decisions for the founder

- Whether #22's fee splitter goes into the next factory (step 7) or a later one. If it goes in, #22 must be ready before the factory deploy; if not, the factory can go out after #19 plus the mint-bounce fix.
- Who refreshes #20: the branch for #19 may hold unpushed work on the founder's PC (noted in #20), so the refresh is done as a new PR into the #19 branch, as #20 was.

## Not verified here

- No browser check of the merged app.
- No on-chain read of the mainnet factory or TEST1: this environment cannot reach toncenter, tonapi or STON.fi. Those records stay UNVERIFIED here.
- Contract suite and app tests were not run on the merged tree; each PR's own CI result is all that is cited above.
