# Enhanced end-of-match celebration — slice plan

Source: [Enhanced end-of-match celebration](../dev/idea8.md), including all accepted final decisions. Both slices remain in scope in their established order. This document plans the work; it does not authorize implementation, commits or deployment.

## Ordered slices

1. **Shared victory sound**

   **What changes:** After final visual playback settles, every live observer receives the existing victory effect when authoritative winners exist. Victory replaces completion; winnerless matches retain completion. Blocked opportunities expire permanently.

   **How to verify manually:** Open the same local match in separate winner and non-winner browser contexts, unlock audio, and finish the match. Confirm each hears victory exactly once after final playback, without the completion effect. Repeat with shared winners and a winnerless finish. Exercise mute, zero master volume and locked audio, then restore audibility: skipped effects must stay skipped. Reload and reconnect to completed matches without replay. Confirm triumph music retains its existing timing and behavior.

   Add focused lifecycle tests for duplicate snapshots, recovery, pending final playback and teardown. Update recipient assertions to the accepted behavior while preserving other sound-effect policies. Run relevant audio/music regressions, frontend build and lint.

   **What it deliberately does not do yet:** No winning-robot enlargement or pulsation.

2. **Winning robot enlargement and pulsation**

   **What changes:** After final visual playback settles, currently rendered robots belonging to authoritative winners enlarge to approximately 120% and pulse continuously. Historical finished boards show highlighting immediately. Reduced motion uses static enlargement.

   **How to verify manually:** Watch a winning finish and confirm enlargement begins after the final movement settles. Observe several pulse cycles; winning robots remain centred while losing robots remain unchanged. Repeat with shared winners. Reload and reconnect: highlighting appears immediately without audio replay. Enable reduced motion and confirm static 120% enlargement. Test winnerless matches and absent winning robots. Leave or change matches and confirm celebration stops. Check small and landscape screens; existing overlap and edge clipping are acceptable.

   Add focused rendering, lifecycle and reduced-motion checks. Verify scaling preserves existing positioning and rotation. Re-run slice 1 checks, relevant presentation/responsive regressions, frontend build and lint. Complete one focused manual pass and record unavailable checks.

   **What it deliberately does not do yet:** No additional celebration features; this completes the approved scope.

## The riskiest slice

Slice 1 must distinguish live, historical and recovered finishes while waiting for visual playback, without retaining blocked audio for later playback. It is already first.

## What is not in any slice

No music changes, new assets or dependencies, gameplay changes, absent-robot reconstruction, board/result-screen changes, neighbour adjustments, particles, confetti, camera effects or separate winner/loser variants. All approved requirements fit the two slices.

Reuse the existing audio, robot rendering and animation infrastructure. Preserve board geometry, robot positions, collision boundaries, game rules, scoring, winner determination, gameplay timing and graphical playback timing. Animation callbacks must never modify gameplay state.

Exact scaling, easing and animation duration remain delegated implementation decisions. The brief's suggested 115–125% range and approximately 1,000 ms cycle are starting points; approximately 20% enlargement and continuous pulsation remain requirements. Keep each robot visually centred and celebrate all rendered winners simultaneously while the completed board remains visible.
