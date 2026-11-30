# Enhanced end-of-match celebration

## Goal

Make the end of a match feel more dramatic and celebratory through shared victory audio and visually highlighted winning robots.

## 1. Shared victory sound

Play the existing victory sound effect for all connected players observing the live match conclusion, regardless of whether they won or lost.

- Reuse the existing victory sound asset.
- For a match with one or more authoritative winners, replace the ordinary completion sound with the victory sound for every connected observer. Never play both finish effects.
- For a winnerless match, preserve the existing ordinary completion sound.
- Play the sound at most once per match per client.
- Support both single and shared winners.
- Do not play the victory sound if the match ends without a winner.
- Start the victory sound only after final visual playback has settled, preserving the existing finish-effect timing.
- Respect existing mute, volume, browser-unlock and sound-suppression policies.
- Do not replay historical victory sounds when loading or reconnecting to a completed match.
- Blocked audio opportunities expire permanently. Do not introduce delayed victory playback after unmuting or unlocking audio.

This requirement concerns the victory sound effect, not the background triumph music. Existing background music behaviour remains unchanged.

## 2. Winning robot animation

When the authoritative match state becomes finished with one or more winners, visually celebrate currently rendered winning robots on the existing game board after final visual playback has settled.

- Winning robots grow to approximately 120% of their normal visual size.
- Winning robots continuously pulse around this enlarged size.
- A suggested scaling range is 115–125%, with a smooth animation cycle of approximately 1,000 ms.
- Keep each robot visually centred on its board position.
- Animate all winning robots simultaneously.
- Losing robots retain their normal appearance.
- Highlight only currently rendered robots belonging to authoritative winners. Do not reconstruct absent robots.
- Visual overlap and existing board-edge clipping are acceptable; do not alter neighbouring robots or board layout to accommodate enlargement.
- Continue the celebration while the completed game board remains visible.
- Stop the animation when leaving the game or when the displayed match changes.

The scaling is purely visual. It must not affect board geometry, robot positions, collision boundaries or gameplay mechanics.

For reduced-motion preferences, use a static 120% enlargement without pulsation.

## 3. Lifecycle invariant

Winning robot highlighting derives exclusively from the authoritative finished match state and winning placements.

Loading or reconnecting to a completed match displays the winning robot highlighting immediately without replaying the victory sound. Live celebration waits for final visual playback to settle; it must not change that playback's timing.

Animation callbacks must never modify gameplay state.

## 4. Scope constraints

- Reuse existing audio, robot rendering and animation infrastructure.
- No new assets or third-party dependencies.
- No changes to background music.
- No changes to game rules, scoring, timing or winner determination.
- No changes to the board layout or result screen.
- No additional particle effects, confetti or camera animations.
- No separate winner and loser presentation variants.
- No reconstruction of absent robots, additional board space or rearrangement of neighbouring robots.

## 5. Acceptance criteria

- Both winning and losing players hear the existing victory sound once after final visual playback settles during a live winning match conclusion, subject to existing audio policies. The ordinary completion sound does not also play.
- All currently rendered winning robots visibly grow by approximately 20% and continuously pulse after final visual playback settles.
- Losing robots remain unchanged.
- Shared winners are celebrated simultaneously.
- A match without winners preserves the ordinary completion sound and triggers neither victory audio nor winning robot animations.
- Loading or reconnecting to a finished match immediately restores the visual highlighting without replaying victory audio.
- Muted, zero-volume, browser-locked or otherwise suppressed finish audio never plays later after settings changes or a trusted gesture.
- Reduced-motion preferences disable pulsation.
- Existing gameplay and background music behaviour remain unchanged.

## 6. Implementation slices

Both slices remain in scope in this established order:

1. Shared victory sound.
2. Winning robot enlargement and pulsation.

## 7. Delegated decisions

Exact scaling, easing and animation duration are delegated implementation decisions. The suggested values are starting points rather than strict requirements.

One focused manual verification pass is sufficient. Include separate winner and non-winner browser contexts, shared winners, winnerless completion, blocked audio, reload, recovery and reduced-motion preferences. Exercise final visual playback settling and cleanup when leaving or changing matches. Record any checks unavailable in the environment.

All product decisions are settled. Remaining technical choices and minor visual tuning are delegated to the developer; no further product clarification is required.

Proceed to planning.
