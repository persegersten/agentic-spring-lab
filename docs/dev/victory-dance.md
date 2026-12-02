## Problem Statement

Winning robots currently enlarge and pulse after a match ends. The player wants
the celebration to feel more spectacular and playful by adding a dance to that
existing effect. The change must remain purely visual.

## Solution

Add a repeating left-and-right rocking rotation to winning robots while retaining
their existing enlargement and pulse. The player chose a playful rocking dance
rather than continuous full rotations.

Keep the current celebration rules: every currently rendered winning robot starts
celebrating after final visual playback settles, continues while the finished
board is displayed, and celebrates immediately when a completed match is loaded
or recovered. Reduced motion keeps a static 120% enlargement with no pulse or
dance rotation. Positions, authoritative directions, gameplay and audio retain
their current behavior.

## User Stories

1. As a player, I want winning robots to rock left and right, so that the end-of-game celebration feels playful and lively.
2. As a player, I want the dance to accompany the existing pulse, so that the celebration gains movement while keeping its familiar emphasis.
3. As a player, I want repeated alternating turns rather than continuous spins, so that the winning robots appear to dance.
4. As a player, I want winning robots to remain centered on their cells, so that their celebration does not look like movement across the board.
5. As a player, I want the existing enlargement and pulse range preserved, so that winners remain visually prominent.
6. As a player, I want all rendered winning robots to celebrate, so that every winner is represented, including shared winners.
7. As a player, I want the same celebration for human-controlled and bot-controlled winning robots, so that winner presentation remains consistent.
8. As a player, I want shared winners to begin celebrating together with a consistent rhythm, so that their joint win feels coordinated.
9. As a player, I want losing robots to retain their existing appearance, so that the celebration clearly identifies the winners.
10. As a player, I want a winnerless finish to have no victory dance, so that the effect follows the authoritative result.
11. As a player, I want the dance to begin after final movement settles, so that it does not obscure the last actions of the match.
12. As a player, I want the dance to repeat while I view the finished board, so that the celebration remains visible while I inspect the result.
13. As a player, I want ordinary state refreshes to preserve the ongoing dance, so that it does not continually restart.
14. As a player reopening a finished match, I want its winners to celebrate immediately, so that the completed result retains its visual emphasis.
15. As a reconnecting player, I want recovered finished matches to show the celebration without replaying finish audio, so that recovery preserves the existing audio rules.
16. As a player using reduced motion, I want a static enlarged winner display without pulsing or rocking, so that the result remains clear without animated movement.
17. As a player changing my reduced-motion preference while viewing a result, I want the celebration to adapt immediately, so that my current preference is respected.
18. As a player, I want names and shield badges to remain readable and stationary, so that the dance does not rotate surrounding information.
19. As a player, I want a robot's game-facing direction and position to remain unchanged by the dance, so that the celebration cannot change or misreport game state.
20. As a player, I want leaving or switching matches to end the previous celebration, so that animations cannot carry into another game.
21. As a player on a small or landscape screen, I want the dance to fit the existing board presentation, so that the effect remains usable on my device.
22. As a player, I want only robots already present on the board to dance, so that the celebration does not invent or reconstruct absent robots.
23. As a player, I want existing music and finish sounds to retain their volume, recipients and timing, so that this visual improvement preserves the audio behavior.

## Implementation Decisions

- Extend the existing game-board winner presentation and celebration styling. Keep eligibility based on authoritative finished status, settled visual playback and winning placements. Do not introduce a separate winner calculation or new game state.
- The dance is an additive visual rotation around each robot's center, alternating to either side of its resting orientation. It must not accumulate full turns or update authoritative direction, accessible direction labels, cell coordinates or gameplay state.
- Preserve the existing pulse: approximately 120% enlargement, oscillating between 115% and 125% over a 1,000 ms eased cycle. Compose rotation with the pulse so neither animation replaces the other.
- Exact rocking angle, easing and phase relationship with the pulse are delegated implementation tuning. A modest angle of approximately 15 degrees to each side over roughly one second is a suggested starting point, not an accepted numerical requirement. Aim for a smooth repeating loop with no abrupt reset.
- Apply the effect to all currently rendered robots belonging to authoritative winners, including shared winners and human-controlled winners. Preserve simultaneous shared-winner onset and use a consistent rhythm. Losers and winnerless matches receive no dance.
- Preserve the current lifecycle. Live celebration waits for final playback; initial or recovered finished matches celebrate immediately. Routine snapshots do not restart the animation. No animation-phase persistence across reloads or recovery is required.
- Keep robot translation and gameplay-facing rotation independent from the celebration transform. Preserve existing recoil and laser-spin behavior. Do not rotate name labels or shield badges.
- Respect reduced motion from initial rendering and during live preference changes. Reduced motion disables both pulse and dance, retains static 120% enlargement and removes the dance offset. Re-enabling motion may resume the celebration without triggering any audio.
- Keep the celebration within the existing board geometry. Existing overlap and edge clipping remain acceptable; no cell resizing, robot relocation, neighbor rearrangement or reconstruction of absent robots is required.
- Leaving the board or changing match identity retires the previous animation through the existing presentation lifecycle. Animation callbacks must never mutate gameplay state or trigger sound.
- Reuse the current frontend animation infrastructure. No backend changes, database migrations, API changes, assets or dependencies are required.
- Update the maintained celebration documentation to describe rocking plus pulsing and the reduced-motion behavior.

## Testing Decisions

- Use the existing browser game-board celebration seam. Its current tests already cover pulsing winners, centered geometry, shared wins, historical/recovered results, authoritative direction, reduced motion and cleanup. No new test interface is proposed.
- Assert observable rendered behavior rather than requiring particular keyframe names, wrapper nesting or animation-library calls. Test the combined result so a correct implementation can change its transform composition without breaking the tests.
- Sample a complete repeating cycle to show alternating angular offsets on both sides of the resting orientation while the pulse remains within its established scale range. Verify the loop repeats without accumulating full turns or moving the robot's center.
- Account for rotation when measuring pulse scale. A single matrix component is no longer a valid uniform-scale measurement if scale and rotation share a transform; measure the magnitude of the transformed basis vector or use equivalent rendered geometry.
- Exercise robots with different authoritative directions. Their rendered dance offsets may change while their reported game-facing directions, accessible labels and cell coordinates remain unchanged. Preserve current gameplay movement and laser-spin regression coverage.
- Verify all rendered shared winners celebrate together, losers remain unchanged, winnerless matches do not dance and absent robots are not reconstructed. Confirm routine snapshots do not reset the ongoing animation.
- Preserve the live-finish timing checks and the immediate visual celebration checks for historical reload and recovered finished matches. Assert that the visual change does not replay finish audio.
- Verify initial reduced motion and preference changes during an active celebration: static 120% enlargement, no rocking or pulsing, and no new audio when motion resumes.
- Retain cleanup and match-switching checks, and inspect small portrait and landscape layouts using the existing responsive browser fixtures. Labels and badges must remain readable and stationary.
- Run the relevant celebration/presentation browser tests, frontend production build with typechecking and lint after implementation. A focused visual inspection should assess whether the dance reads as playful; automated transform checks alone cannot establish that impression. Report executed checks, results and unavailable manual or device verification.
- Existing celebration tests include timing-sensitive assertions, and earlier repository-wide verification found unrelated soundtrack and board expectations that also failed on the starting revision. Investigate failures in context and report baseline/infrastructure limitations explicitly rather than weakening the agreed behavior.

## Out of Scope

- Continuous full-turn victory spins, traveling dances, jumping or changes to robot positions.
- New pulse sizing, confetti, particles, camera effects, result screens or different winner/loser animation variants.
- Dancing losers, winnerless celebrations, reconstructed robots or bot-only winner eligibility.
- Changes to game rules, winner determination, authoritative directions, movement, collision handling, scoring or backend authority.
- Changes to sound assets, audio volume, recipients, playback timing, mute behavior or replay rules.
- New settings, dependencies, assets, APIs, database schema, deployment or infrastructure work.

## Further Notes

Tracking issue: [#75](https://github.com/persegersten/agentic-spring-lab/issues/75).

The user explicitly selected the playful left-and-right dance and accepted the
existing celebration lifecycle and reduced-motion behavior. This specification
captures the agreed scope for subsequent implementation.

Angle and rhythm remain delegated visual tuning. The suggested values above are
starting points, not additional user-confirmed constraints.

No glossary or relevant ADR currently exists. This reversible presentation change
introduces no new project-specific domain terminology and does not warrant an ADR.

## Implementation and verification

The existing celebration keyframes now rock the artwork 15 degrees to either side
on the original 1,000 ms pulse cycle. The pulse scale, timing and easing remain
unchanged. No gameplay, direction, eligibility, lifecycle or audio code changed.

- TDD: the new browser scenario failed on the original pulse because rotation
  stayed at zero, then passed with the rocking keyframes.
- All **10 focused celebration browser tests passed**, covering repeated rocking,
  pulse scale, shared winners, fixed centers and labels, different game-facing
  directions, live finish timing, reload/recovery, reduced motion, winnerless and
  absent winners, and cleanup when leaving or changing matches.
- Frontend production build (including TypeScript checking), lint and whitespace
  checks passed. The 320×568 screenshot was inspected for layout and readability.
- The full default acceptance suite completed: **195 passed, 38 failed** (233
  total, 13.5 minutes). All 10 celebration checks passed again within that run,
  along with the responsive-layout checks. Failures concern obsolete soundtrack
  references and existing board, lobby, round-playback, recovery and scoring
  expectations outside this visual change. These suites were already failing
  during the preceding audio work; they were not broadened into this task.
- Post-commit review against starting revision
  `539830270d20ab50a978e522a84d25fd7b3ec012` found **zero Standards findings** and
  **zero Spec findings**. No review fixes were required.
- Backend unit tests were not rerun for this CSS-only production change.
- Human assessment of the dance's playfulness, physical-device viewing, other
  browsers and separately configured fixture-only suites remain unverified.
