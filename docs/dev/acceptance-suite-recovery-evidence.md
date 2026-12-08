# Acceptance suite recovery evidence

## Baseline comparison

Starting revision `e04ab3f`; pre-instructions baseline `1a3e2ca`.
The 41 cases from `/tmp/wreckage-instructions-full.log` were selected by exact
file/title and discovered independently on both archived revisions (41/11 files
each). Each archive used its own version of the tests and helpers, shared installed
dependencies, Chromium, three workers, zero retries, and fresh in-memory,
deterministic backend and Vite servers. Ports were 18090/15176 and 18091/15177.
No test source was transplanted between revisions. Backend sources were identical.
Both historical launchers were bypassed in the temporary comparison configs with
`bash mvnw -o -q spring-boot:run`, the same test profiles and capacity 200. This
explicit harness adjustment handles the non-executable wrapper equally on both
revisions; it does not change application or test behavior.

Baseline: **35 failed, six passed**. Starting revision: **37 failed, four passed**.
The two differing cases intercepted removed OGG URLs; neither intercepted the real
MP3. Their baseline passes raced the real MP3 decode. They are invalid tests, not
evidence that instructions broke audio. The repaired checks intercept the configured
asset and wait for its request/failure before asserting silence.

Artifacts retained locally under `/tmp/wreckage-green`: `baseline.log`, `head.log`,
`baseline-report.json`, `head-report.json`, and the corresponding `*-artifacts`
folders contain screenshots, videos and traces. `recorded-failures.json` records
the exact selection. Those temporary paths are local evidence, not required inputs
to the checked-in runner.

Four recorded failures passed on both replays. Their original failure causes
were not reproduced and remain unconfirmed; they are not classified as either
pre-existing bugs or instructions regressions. All four checks remain enabled
and included in the complete verification runs.

## Per-case classification

“Both fail” is baseline/current, including timeout results. Classification uses
the observed failure and current game rules, rather than equal totals alone.

| File / original case | Baseline → current | Cause and replacement |
| --- | --- | --- |
| `background-music.spec.mjs` — failed music leaves real sound effects and command submission usable (invalid) | passed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — a delayed music load cannot play after finishing or a later gesture | passed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — both clients follow all four flag phases with sequential fades and unchanged ownership-transfer playback | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — rapid captures replace fade-out and fade-in targets without playing skipped tracks | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — multiple captures in one snapshot select only the latest authoritative phase | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — terminal state cancels a pending phase transition (finish) | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — terminal state cancels a pending phase transition (leave) | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — a superseded delayed load cannot interrupt the current phase | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — failed later music is silent while commands and subsequent valid phases keep working | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — direct loading and recovery use the current phase without restarting unchanged music | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — a delayed real browser unlock starts only the latest authoritative phase | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — HTML5 phase transitions remain sequential and respect controls during fades | failed → failed | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — live triumph plays once for winner and other observer; all observers receive victory instead of completion (shared=false) | passed → passed | Passed on both; retain existing checks. |
| `background-music.spec.mjs` — blocked live triumph stays skipped after settings and gestures (gesture) | passed → passed | Passed on both; retain existing checks. |
| `background-music.spec.mjs` — pending triumph cannot start after cancellation or retry after failure (failure) | passed → passed | Passed on both; retain existing checks. |
| `background-music.spec.mjs` — live finish replaces a pending phase load and leaving an audible finale cleans up | timedOut → timedOut | Obsolete OGG URLs/durations. Use current MP3 files and real playback generations; hold/fail the next actual phase load. |
| `background-music.spec.mjs` — shared victory waits for final visual playback while triumph keeps its original timing | failed → failed | Timing: audible MP3 decode can finish after visual settlement. Check finale request before settlement and victory effect after settlement independently. |
| `basic-game-view.spec.mjs` — all players see the same server-owned game board in planning | failed → failed | Retired planning labels / incomplete continuous snapshot. Preserve board agreement, all cardinal orientations and cumulative rotation. |
| `basic-game-view.spec.mjs` — robot barrels point in the server forward direction | failed → failed | Retired planning labels / incomplete continuous snapshot. Preserve board agreement, all cardinal orientations and cumulative rotation. |
| `complete-match.spec.mjs` — two players complete a deterministic authoritative match | failed → failed | Seven-round completion retired. Drive real continuous match to all four owned flags and verify shared final state/reload. |
| `edge-wall-blocking.spec.mjs` — an edge wall visibly blocks authoritative vehicle movement | failed → failed | Retired program submission. Wait for execution tick of reverse command and assert authoritative wall block on both clients. |
| `game-feel.spec.mjs` — M1: enabling reduced motion stops an active robot and conveyor tween immediately | passed → passed | Passed on both; retain reduced-motion check. |
| `game-round.spec.mjs` — players select five of eight private programming cards and reorder them | failed → failed | Private hand/reordering retired. Verify immutable accepted queue and isolation between players. |
| `lobby-start.spec.mjs` — the host starts planning for every connected player | failed → failed | Retired planning labels / deterministic fixture has no obstacles. Preserve host authority, dimensions, stable geometry and late-join rejection. |
| `lobby-start.spec.mjs` — the lobby starts and renders a stable Random Corridors board | failed → failed | Retired planning labels / deterministic fixture has no obstacles. Preserve host authority, dimensions, stable geometry and late-join rejection. |
| `lobby-start.spec.mjs` — a waiting lobby stays open until the host starts and then rejects late joins | timedOut → timedOut | Retired planning labels / deterministic fixture has no obstacles. Preserve host authority, dimensions, stable geometry and late-join rejection. |
| `reconnect-state-recovery.spec.mjs` — reload during planning restores map, round and private planning state | failed → failed | Retired private hand/program/round transitions. Preserve session, map, accepted queue, shield, peer continuity and server-owned ticks. |
| `reconnect-state-recovery.spec.mjs` — a temporary player disconnect does not change another players state | failed → failed | Retired private hand/program/round transitions. Preserve session, map, accepted queue, shield, peer continuity and server-owned ticks. |
| `reconnect-state-recovery.spec.mjs` — reload restores a locked private program | failed → failed | Retired private hand/program/round transitions. Preserve session, map, accepted queue, shield, peer continuity and server-owned ticks. |
| `reconnect-state-recovery.spec.mjs` — reload after automatic round transition does not advance twice | failed → failed | Retired private hand/program/round transitions. Preserve session, map, accepted queue, shield, peer continuity and server-owned ticks. |
| `results-and-respawn.spec.mjs` — finished game shows authoritative shared placements and scores | failed → failed | Incomplete snapshots and retired score/program UI. Preserve shared placements, flag counts, crash gating and respawn identity. |
| `results-and-respawn.spec.mjs` — crashed player is waiting for respawn and does not receive a program | failed → failed | Incomplete snapshots and retired score/program UI. Preserve shared placements, flag counts, crash gating and respawn identity. |
| `round-playback.spec.mjs` — players receive and play the same server ordered event sequence | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — local program stays read-only and follows authoritative registers through playback | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — playback stays paused and automatically starts the next round when finished | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — playback removes a vehicle exactly when its crash event is reached | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — programming-card Laser renders its beam and both displacement steps | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — finishing the last round does not request another round | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `round-playback.spec.mjs` — playback visibly applies a conveyor event | failed → failed | Retired round controls/debug UI and incomplete snapshots. Preserve ordered moves, queue execution, crash, conveyor, finish and laser visuals at consecutive ticks. |
| `scoring.spec.mjs` — score table follows authoritative score events and shows checkpoint progress | failed → failed | Incomplete snapshots and retired internal-point UI. Verify flag capture and hidden internal control-point scores with valid ticks. |
| `scoring.spec.mjs` — control point is visible and its round-end event updates score after the final conveyor | failed → failed | Incomplete snapshots and retired internal-point UI. Verify flag capture and hidden internal control-point scores with valid ticks. |

## Coverage changes

No test is skipped or quarantined. No product mechanics or asset choices are
changed. The removed hand selection/reordering, register display, manual pause,
clipboard debug panels and client-owned next-round UI belonged to retired gameplay.
Their tests now exercise the corresponding current queue and bounded tick playback.
Laser expectations follow the documented single-tile push plus cardinal turn.
Player standings use flags, including shared ranks; internal points/crashes stay
hidden. Recovery tests allow server ticks to continue during navigation rather than
requiring the game to stop at a round boundary.

## Runner and timing repairs

The checked-in launcher uses `bash ./mvnw`. All three configurations disable
retries and reuse, and run one worker. The default frontend uses an explicit port
and `--strictPort`; the test backend allows 200 concurrent matches. `test:all`
runs all three configurations sequentially with their own fresh servers.

Initial targeted run: 45/51 music checks passed; six failures guided the real-asset
load interception and phase observation fixes. Next repair run: 70/76 passed;
two trace errors and four replacement-test synchronization errors remained.
The focused follow-up passed the orientation, full match, ordered two-observer
playback and phase checks, but overall deadlines interrupted two long finale
checks and the wall check. Traces showed the finale assertions completing near
the test deadline; interrupted cleanup also produced truncated ZIP errors.
A discovery command shared the artifact directory during the earlier run, so
those interrupted artifacts are not used as correctness evidence.

Browser concurrency was reduced from three to one to avoid resource contention
(the host load reached 17). The wall scenario retains its original 45-second
budget. The long two-observer finale flow has a 90-second total budget; its
individual fade/effect and cancellation assertions remain intact. Playback order
is captured by a DOM observer so checking the second client cannot miss its short
intermediate state. Accepted-command checks await navigation readiness. Mock
orientation changes increment the authoritative revision. None of these repairs
retries a failing test or changes the game rules.

The final serial focus run passed six of seven checks (including both live-finale
variants, all phase transitions, cardinal rotation, a full match and two-client
playback). The remaining wall check was corrected after trace inspection proved
walls deliberately emit no movement event. It now captures `lastExecutedCommand`
for the submitted reverse, verifies the execution tick and unchanged active robot
on both clients. Its final focused run passed (1/1). A later NOP snapshot cannot
substitute for the execution response.

## Additional failures found by the complete run

The first complete-run attempt stopped at the default configuration: **244/246
passed**, with failures in the replacement live queue test and the unchanged M1
recoil test. The next configuration and second pass were not launched. Its log
is retained as `/tmp/wreckage-green/full-1.log`.

The queue test incorrectly required three UI clicks to finish within one real
tick; a legitimate shift produced `LASER, REVERSE_1, null` in slots 3–5. It now
uses one confirmed command for private-queue and read-only-display coverage.
The existing deterministic `command-queue` scenarios still verify three accepted
commands, first-open destinations, a full queue and disabled command buttons.

The recoil test directly polled a transient `data-impact` flag and could miss its
short lifetime. It now records that flag in the existing animation-frame history,
while retaining assertions for multiple distinct recoil transforms and unchanged
robot coordinates. No animation behavior or duration was changed. The new
focused check passed **2/2** (`timing.log`, 25.5 seconds).

The complete two-pass gate was restarted after these source changes, with no
retries and no skipped cases.

## Review and follow-up

Implementation commit: `4822b3a`. Parallel read-only reviews compared it with
`e04ab3f`: Standards found zero issues; Spec found one P2 timing race in private
queue restoration. A live API read and an independently polling UI could observe
different ticks; a slow reload could also finish after command execution.

The queue-restoration case now holds an authoritative snapshot at a fixed tick
and verifies all five restored slots, identity, read-only display and zero implicit
submissions. Separate real-backend cases retain command acceptance/privacy,
full-match execution and server ticking through reconnect. The focused group
passed **3/3** (`review-fix.log`, 28.1 seconds), and the Spec reviewer confirmed
the P2 resolved.

The in-progress gate was interrupted for this fix and is not counted as green:
`green-1.log` reports **140 passed, one failed, one interrupted, 104 not run**.
The failure was a terminal-audio fixture race: changing polling state before a
click could remove the command button. The terminal state is now delivered in
the command acknowledgment. Both terminal cases passed **2/2**
(`terminal-fix.log`, 23.5 seconds). The Spec reviewer confirmed cancellation
coverage remains intact and reported no additional findings.

## Environment interruptions during final verification

A run in `final-1.log` failed while loading a second observer: Chromium reported
`ERR_NETWORK_CHANGED` for several Vite modules and displayed a blank page. The
attempt was stopped and is not counted as green. Its trace and screenshots are
retained in `/tmp/wreckage-green/network-change-artifacts`.

A subsequent complete pass (`verified-1.log`) passed **279/279**: 246 default,
31 flag/theft/limit and two recovery cases. The next default run
(`verified-2.log`) passed 245/246; the live sequential-capture case correctly
found a finished match and disabled commands. Trace inspection established an
environment time discontinuity, rather than a game-rule failure:

- Backend `serverTime` jumped from `06:39:45.432Z` to `07:02:40.599Z` on
  2026-12-08, while the browser's monotonic interval was about 5.04 seconds.
- The match deadline was `06:49:06.531Z`. Expiry and disabled commands were
  therefore correct under the authoritative wall clock.
- The trace and screenshots are retained in
  `/tmp/wreckage-green/clock-jump-artifacts`.

Those attempts do not satisfy two consecutive clean full passes. The gate was
restarted with a command-scoped Linux idle/sleep inhibitor (`systemd-inhibit
--what=idle:sleep --mode=block`). It releases automatically when the verification
command exits. No game duration, time-limit rule, test assertion or retry setting
was changed to accommodate sleep or a clock discontinuity.

## Validation

**Completion criterion met:** two consecutive complete clean passes on the same
application and test revision (`6d64cef`), zero retries, zero failures, no added
skips and fresh servers for each configuration. Only these documentation notes
were edited during the successful gate.

| Configuration | Pass 1 | Pass 2 |
| --- | --- | --- |
| Default Chromium | 246 passed (15.6m) | 246 passed (15.3m) |
| Sequential flags, final flags, match limits and laser theft | 31 passed (4.7m) | 31 passed (4.6m) |
| Retained-database process recovery | 2 passed (3.4m) | 2 passed (3.4m) |
| **Total** | **279 passed** | **279 passed** |

From the repository root, the successful command was:

```bash
systemd-inhibit --what=idle:sleep --mode=block --who='Wreckage acceptance tests' --why='Keep local verification awake so real match deadlines do not expire during suspend' bash -lc 'npm --prefix acceptance-tests run test:all > /tmp/wreckage-green/awake-1.log 2>&1 && npm --prefix acceptance-tests run test:all > /tmp/wreckage-green/awake-2.log 2>&1'
```

The enclosing command exited **0** and the temporary inhibitor released. Full
logs are `/tmp/wreckage-green/awake-1.log` and `awake-2.log`. Expected proxy
connection errors during deliberate backend stops in recovery cases do not
represent failed tests; both recovery cases passed in both runs.

Other checks executed successfully:

- `npm --prefix frontend run build` (TypeScript plus production Vite build).
- `npm --prefix frontend run lint`.
- `bash -n scripts/local-dev/start-backend.sh`.
- `git diff --check`.

No backend game behavior or schema was changed, so no additional backend unit
run was required. The complete acceptance configurations exercised the real
backend, including process restart and retained H2 state. No production system was accessed or deployed, no production secrets were read,
and nothing was pushed.

Standards review: zero findings, including the follow-up fixes. Spec review:
one P2 queue-restoration race, fixed and confirmed resolved; zero remaining
findings. The terminal-audio follow-up was also confirmed to preserve coverage.
