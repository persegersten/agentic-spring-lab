# Restore a green acceptance suite

## Objective

Make the acceptance suite green before deploying the instructions feature.
Establish evidence for each failure rather than assuming failures are harmless or
pre-existing. This task does not authorize production deployment.

## Baseline and classification

- The pre-instructions baseline is `1a3e2ca`, immediately before implementation
  commit `1b93f35`. The current starting revision is `e04ab3f`.
- The latest recorded default run had 244 cases: 203 passed and 41 failed. Two
  instruction regression cases were added afterward, so test discovery must be
  refreshed before implementation.
- First rerun the recorded failing cases against the pre-instructions baseline
  using that revision's own tests and helpers in an isolated checkout. Compare
  with the current revision under equivalent fresh-server and worker settings.
- Pair results by test identity and failure cause, not line numbers or totals.
  Retain evidence for each result, including logs and relevant traces/screenshots.
- Classify failures as introduced regressions, obsolete test expectations,
  existing product bugs, or timing/test-infrastructure problems. Record cases
  that cannot yet be classified as unresolved rather than guessing.
- Current tests import a gameplay fixture that did not exist on the baseline;
  copying those files onto the baseline without their dependencies is not a valid
  baseline comparison. Any necessary harness adjustment must be explicit.

## Agreed repair policy

- Use current game rules to decide whether code or expectations are wrong.
  Preserve intended continuous gameplay; do not restore obsolete round-based
  controls or retired music assets just to satisfy old assertions.
- Replace obsolete expectations with equivalent coverage of current behavior.
  Preserve useful regression protections. Remove a test only when the behavior
  it protects has genuinely been removed, and record the reason.
- Fix real regressions and existing bugs with relevant regression checks. Repair
  timing problems with reliable feedback and observable completion conditions.
- Keep useful tests enabled. Added skips, quarantine, broad assertion weakening
  and retries do not constitute a green result.
- If rules and implementation reveal a genuine unresolved product decision,
  bring that decision back to the user before changing the intended rules.
- Make the checked-in acceptance runner directly usable. The current launcher
  invokes a non-executable Maven wrapper directly; avoid depending on an
  undocumented temporary command to obtain a pass.

## Agreed completion criteria

- Zero failures with retries disabled.
- Targeted checks pass after each repair group.
- Finish with two consecutive clean full-suite runs on fresh local test servers.
- Report baseline comparisons, classifications, changes, removed/replaced
  obsolete tests, commands, results and unavailable verification.
- Do not deploy as part of this cleanup.

## Confirmed scope

The default configuration runs Chromium and excludes five test files. Separate
configurations exercise sequential flags, final flags, match limits, laser theft
and recovery, with their own test-only backend profiles and servers.

Include all three acceptance configurations in the final green gate. One full
pass covers the default configuration, the sequential-flags configuration
(including final flags, match limits and laser theft), and the recovery
configuration. Repeat that complete pass twice consecutively, with retries
disabled and fresh local servers for each configuration.

Source inspection suggests about 246 default cases plus 33 cases in the separate
configurations; confirm counts through discovery rather than treating these
estimates as final run totals.

Backend automated checks relevant to any backend behavior fixes must also run.
No production infrastructure, secrets or deployment changes are part of this
task.

## Design status

The user confirmed the two-clean-run criterion, preservation of useful coverage
while updating obsolete expectations, and inclusion of all three acceptance
configurations. The agreed plan is ready for implementation. At design completion no tests had been
run and no application code had been changed. Implementation evidence is recorded
in [acceptance-suite-recovery-evidence.md](acceptance-suite-recovery-evidence.md). No new
domain terminology or ADR is needed.
