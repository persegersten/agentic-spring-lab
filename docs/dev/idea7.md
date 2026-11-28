# Progressive background music

## Goal

Introduce a progressive background soundtrack that increases the tension and emotional intensity of Wreckage as the match progresses.

The soundtrack consists of five original 8-bit-inspired Baroque compositions, progressing from melancholic and dystopian music to a joyful celebration.

The music should become a recognizable part of the game's identity.

## 1. Music assets

Five prerecorded audio files are supplied:

- 01-awakening.ogg
- 02-pursuit.ogg
- 03-conflict.ogg
- 04-reckoning.ogg
- 05-triumph.ogg

The supplied files are located in `frontend/public/audio/music/`.

The supplied assets are replaceable. Music composition, editing and production are outside the implementation scope.

Do not generate additional music or search for external music libraries.

## 2. Music selection

Music selection follows this precedence, using current authoritative match state:

| Game state | Track |
|---|---|
| Finished match with one or more winners, observed at the live finish | 05-triumph once, subject to the playback rules below |
| Finished match loaded or recovered after completion | Silence |
| Finished match without winners | Silence |
| Running match with Flag 1 available | 01-awakening |
| Running match with Flag 2 available | 02-pursuit |
| Running match with Flag 3 available | 03-conflict |
| Running match with Flag 4 available | 04-reckoning |
| Running match without an available flag | Silence |
| Lobby or outside the game | Silence |

There is no background music from this feature in the lobby.

All players hear the music corresponding to the same match phase, including the final celebration for all connected players observing the live finish. Shared winners also qualify. Playback does not need to be synchronized between browsers.

If the match ends without a winner, stop the background music without playing the triumph track.

## 3. Playback lifecycle

- Tracks 1–4 loop continuously while their corresponding match phase remains active.
- Consume the triumph playback opportunity on the live transition to a finished match. If there is at least one authoritative winner, attempt to play it once for every connected observer.
- If playback is blocked at that transition by mute, zero effective music volume or browser autoplay restrictions, skip triumph permanently. Do not defer it until unmute or a later user gesture.
- When the active flag changes, transition to the corresponding new track.
- Ownership transfers do not change or restart the background track unless authoritative flag availability changes.
- Ordinary state updates must not restart the currently playing track.
- If multiple flags are captured during the same tick, transition directly to the track corresponding to the latest authoritative state.
- Intermediate tracks may be skipped.
- If the match ends during a music transition, the final match state takes precedence.
- Leaving the game screen stops playback.
- Joining or reconnecting to an ongoing match starts the track corresponding to its current phase.
- Reconnecting to an already completed match does not replay the triumph track.
- Loading an already completed match does not play triumph. A finish learned through recovery is historical, rather than a new live finish.
- Looping tracks may start once browser playback is permitted, provided the corresponding running-match phase is still current. This does not permit delayed triumph playback.

## 4. Track transitions

Use a short fade-out followed by a fade-in when switching tracks.

A total transition duration of approximately 800 ms is suggested.

Only one background music track should be audible at a time.

A newer match-phase transition replaces any pending transition. A completed fade must never activate an obsolete track.

Do not delay gameplay, event processing or graphical presentation to accommodate music transitions.

Beat matching and musically synchronized transitions are explicitly out of scope.

## 5. Volume and sound effects

Background music must remain secondary to gameplay sound effects.

- Use a separate music channel based on the existing Howler technology and trusted-gesture handling.
- Respect existing master volume and mute controls.
- Add one independent music volume control to the existing audio settings.
- Allow music volume to be reduced to zero independently of gameplay sound effects.
- Persist the music volume preference using the existing settings mechanism.
- Default music volume to 20%.
- Scale music by both master volume and independent music volume; master mute silences both music and sound effects.
- Load older saved audio preferences with music volume defaulting to 20%, preserving their existing master volume and mute values. Keep the existing fallback when preference storage is unavailable.
- Preserve the existing sound effects, cooldowns, voice limits and suppression policies.
- Do not introduce dynamic ducking or modify existing sound-effect priorities.

Music must not consume existing sound-effect voices or change their cooldowns, suppression policies, priorities or playback behaviour.

## 6. Technical constraints

- Use the existing Howler technology for the separate music channel, reusing browser trusted-gesture handling without changing sound-effect playback policies.
- Do not introduce new third-party dependencies.
- Keep music playback independent of game-engine timing.
- Keep the track-to-match-phase mapping centralized and easy to modify.
- Missing or failed music assets must not prevent gameplay.
- Follow existing browser autoplay restrictions.
- Load, unlock, play and fade callbacks must check that their playback request is still current before activating a track.

## 7. Lifecycle invariant

The desired background track derives exclusively from current authoritative match progression.

Audio callbacks, fade completion and transient gameplay events must never independently determine the active match phase or activate an obsolete track.

## 8. Out of scope

- Game rule changes.
- Backend or API redesign.
- Sound-effect redesign.
- Music composition or asset production.
- Adaptive orchestration or individual instrumental layers.
- Beat synchronization between tracks or clients.
- External streaming services.
- New audio frameworks.

## 9. Acceptance criteria

- Entering an ongoing match starts the correct background track once browser audio playback is permitted.
- Background music loops during each of the four flag phases.
- Capturing a flag changes the background track to the correct next phase.
- Multiple captures during one tick do not cause obsolete tracks to play.
- A live finish with one or more winners offers triumph once to all connected observers.
- A triumph blocked by mute, zero effective music volume or autoplay restrictions is permanently skipped; unmute, reconnect and later user gestures never replay it.
- Finished matches without winners, running matches without available flags, the lobby and screens outside the game have no music from this feature.
- Ordinary state updates and ownership transfers do not unnecessarily restart music.
- Music volume can be adjusted independently of sound effects.
- Existing master volume and mute behaviour remain functional.
- Music defaults to 20%; existing saved master volume and mute preferences survive the addition of music volume.
- Leaving the game stops background music.
- Missing music assets do not interrupt gameplay.
- Existing gameplay and sound effects remain unchanged.

## 10. Implementation slices

All three slices are in scope, in the following priority order:

### Slice 1 — Basic background music

Play and loop the first supplied track during an active match. Include the separate Howler channel, trusted browser unlock, master-volume scaling, master mute, independent persisted music volume defaulting to 20%, backward-compatible preference defaults and teardown when leaving the game. Preserve existing sound-effect playback behaviour.

### Slice 2 — Progressive soundtrack

Connect music selection to authoritative flag availability. Introduce track transitions, simultaneous capture handling and correct reconnect behaviour.

### Slice 3 — Match finale

Consume triumph on the live transition to a finished match with one or more winners, for all connected observers. Permanently skip it when blocked by mute, zero effective music volume or autoplay restrictions. Finished state supersedes pending transitions; finished matches without winners are silent. Never replay historical triumph on loading, reconnecting, unmuting or a later gesture.

## 11. Delegated decisions

Exact gain values, fade durations, playback implementation and control placement are delegated implementation decisions.

One focused listening and integration test pass is sufficient.

All product decisions are settled. All three original slices remain in scope in their established priority order. Preserve existing gameplay sound effects, game rules and game timing. Remaining technical and minor audio-design decisions are delegated to the developer; do not reopen settled product decisions. Proceed to planning.
