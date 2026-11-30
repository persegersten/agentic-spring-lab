# Enhanced end-of-match celebration

## Goal

Make the end of a match feel more dramatic and celebratory through shared victory audio and visually highlighted winning robots.

## 1. Shared victory sound

Play the existing victory sound effect for all connected players observing the live match conclusion, regardless of whether they won or lost.

- Reuse the existing victory sound asset.
- Play the sound at most once per match per client.
- Support both single and shared winners.
- Do not play the victory sound if the match ends without a winner.
- Respect existing mute, volume, browser-unlock and sound-suppression policies.
- Do not replay historical victory sounds when loading or reconnecting to a completed match.
- Do not introduce delayed victory playback after unmuting or unlocking audio.

This requirement concerns the victory sound effect, not the background triumph music. Existing background music behaviour remains unchanged.

## 2. Winning robot animation

When the authoritative match state becomes finished with one or more winners, visually celebrate all winning robots on the existing game board.

- Winning robots grow to approximately 120% of their normal visual size.
- Winning robots continuously pulse around this enlarged size.
- A suggested scaling range is 115–125%, with a smooth animation cycle of approximately 1,000 ms.
- Keep each robot visually centred on its board position.
- Animate all winning robots simultaneously.
- Losing robots retain their normal appearance.
- Continue the celebration while the completed game board remains visible.
- Stop the animation when leaving the game or when the displayed match changes.

The scaling is purely visual. It must not affect board geometry, robot positions, collision boundaries or gameplay mechanics.

For reduced-motion preferences, use a static 120% enlargement without pulsation.

## 3. Lifecycle invariant

Winning robot highlighting derives exclusively from the authoritative finished match state and winning placements.

Loading or reconnecting to a completed match displays the winning robot highlighting without replaying the victory sound.

Animation callbacks must never modify gameplay state.

## 4. Scope constraints

- Reuse existing audio, robot rendering and animation infrastructure.
- No new assets or third-party dependencies.
- No changes to background music.
- No changes to game rules, scoring, timing or winner determination.
- No changes to the board layout or result screen.
- No additional particle effects, confetti or camera animations.

## 5. Acceptance criteria

- Both winning and losing players hear the existing victory sound during a live match conclusion, subject to existing audio policies.
- All winning robots visibly grow and pulse.
- Losing robots remain unchanged.
- Shared winners are celebrated simultaneously.
- A match without winners triggers neither victory audio nor winning robot animations.
- Reconnecting to a finished match restores the visual highlighting without replaying victory audio.
- Reduced-motion preferences disable pulsation.
- Existing gameplay and background music behaviour remain unchanged.

## 6. Implementation slices

Both slices are in scope:

1. Shared victory sound.
2. Winning robot enlargement and pulsation.

## 7. Delegated decisions

Exact scaling, easing and animation duration are delegated implementation decisions. The suggested values are starting points rather than strict requirements.

One focused manual verification pass is sufficient.

Proceed to planning.