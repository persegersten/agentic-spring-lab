# Shared audio controls

Published specification: [GitHub issue #74](https://github.com/persegersten/agentic-spring-lab/issues/74).

## Agreed behavior

Provide one sound on/off button and one master volume slider. Remove the
independent music volume slider.

The master volume scales a fixed relative mix:

| Audio | Relative level | At 50% master | At 100% master |
| --- | --- | --- | --- |
| Game sound effects | 100% | 50% | 100% |
| Background music | 20% | 10% | 20% |
| End-of-game audio, including ending music | 100% | 50% | 100% |

These are channel levels. Preserve the existing balance between individual
effects, including quieter movement, louder lasers and remote-effect attenuation.
The ending music uses the full master level rather than the background music
ratio. Preserve the existing balance of short finish effects.

Switching sound off silences every channel without changing the saved slider
position. Switching it back on restores the mix at that position, subject to the
existing playback rules. Master volume zero also silences every channel.

## Preferences

- Keep the default master volume at 50% and sound enabled by default.
- Remember master volume and the on/off setting across reloads.
- Preserve existing saved master volume and mute preferences.
- Ignore previously saved independent music levels; background music always uses
  the fixed 20% ratio.
- Keep the existing session-only fallback when preference storage is unavailable.

## Playback rules

Preserve existing assets, recipients, timing, fades, browser audio unlocking,
suppression, recovery and navigation behavior. In particular:

- Ending music and the short finish effect retain their existing separate timing.
- Muted, zero-volume or otherwise blocked finish opportunities are consumed and
  never replayed by unmuting, raising the slider or unlocking browser audio.
- Historical completed matches remain silent.
- Eligible ongoing background music may resume when audibility returns.
- Winnerless finishes retain the existing completion effect without ending music.
- Changing the slider updates active playback without restarting tracks or
  extending fade deadlines.

## Verification for implementation

Update relevant audio policy and browser tests to cover the fixed ratios,
ending-music gain, one remaining slider, persisted preferences and old preference
migration. Exercise mute/unmute and zero volume, including during ending playback
and fades. Retain lifecycle regression coverage. Run relevant automated tests,
frontend build and lint, and report any unavailable listening or device checks.

## Design status

The user confirmed the shared understanding and requested publication as a spec.

Implemented the shared controls and fixed relative mix. Existing effect gains,
configured assets and finish playback rules are preserved. Background fade-outs
use the outgoing track's 20% ratio while ending music uses the full master level.

This reversible control and mix adjustment does not warrant an ADR. No new
project-specific domain terms were introduced that require a glossary entry.

## Implementation verification

- Frontend production build (including TypeScript checking), lint and diff
  whitespace checks passed.
- Final focused Playwright run: **45 passed** (43 audio/music/finish policy tests
  and two browser scenarios covering the shared controls and full-level ending
  music). The browser scenarios cover 50%/100% gains, legacy music volume zero,
  mute, zero master, reload, saved settings and cancellation without replay.
- Other browser runs exercised preference validation, blocked storage, narrow and
  landscape controls and real HTML5 music playback. An outdated storage-fallback
  expectation was corrected. The shared-control scenario now sends a trusted
  keyboard gesture when restoring audibility; ending playback assertions allow
  15 seconds for the configured MP3 to load and report actual playback state.
- A broader audio/presentation run completed with **89 passed, 11 failed** before
  those final browser-test adjustments. Failures included the earlier versions
  of the two new scenarios and existing timing-sensitive presentation checks.
- The full default acceptance suite was attempted: all **232 cases were
  dispatched**, with **53 failures logged** before a daemon restart interrupted
  the final summary. Failures include obsolete OGG references, older board/round
  expectations and timing-sensitive checks. A concurrent review run initially
  reused its artifact directory and caused additional report errors; subsequent
  focused runs used separate artifact directories.
- Baseline comparison against starting revision
  `4b92a49cfa3d57f1ecb10fa772d1bec922894e37`: **six of seven selected existing
  tests also failed**, reproducing obsolete music references and board/animation
  assertion failures. These unrelated behaviors were not changed.
- Full backend suite, rerun outside the sandbox to permit local test sockets:
  **269 passed, six failed, no errors** (275 total). Failures concern accepted
  queues, concurrency and bot queue expectations in unchanged backend code.
- Standards/spec review found no functional violations. The review identified
  missing explicit zero-volume coverage during loop fades; that coverage was
  restored and passes in the final policy run.
- Human listening, physical devices, other browsers and the separately configured
  fixture-only acceptance suites were not verified.

The focused audio checks are green; the repository-wide suites are not green.
