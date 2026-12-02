# Game presentation assets

## Shipped assets

| Asset | Source / original filename | License | Modifications |
| --- | --- | --- | --- |
| `frontend/public/audio/*.wav` | Original Wreckage synthesis; filenames below | CC0 1.0 (see bundled `audio/LICENSE.txt`) | None after generation |
| `frontend/public/audio/music/*.ogg` | Five original tracks supplied for [progressive background music](dev/idea7.md) | Not specified in the supplied brief | Unmodified supplied files |
| Robot artwork | Original inline SVG in `GameBoard.tsx` | Project source; no external artwork | N/A |
| M3 beams, sparks, debris, destruction, respawn and capture effects | Original inline SVG in `BoardEffects.tsx` / `LaserEffects.tsx` and CSS in `game-polish.css` | Project source; no external artwork | N/A |
| HUD and command icons | Original inline SVG in `Icon.tsx` | Project source; no external artwork | N/A |
| Motion for React and its Motion dependencies | https://motion.dev, npm `motion` 14.14.0 | MIT; bundled at `public/licenses/motion-MIT.txt` | Unmodified dependencies |
| tslib (Motion dependency) | https://github.com/microsoft/tslib | 0BSD; bundled at `public/licenses/tslib-0BSD.txt` | Unmodified dependency |
| Howler.js | https://github.com/goldfire/howler.js, npm `howler` 2.2.4 | MIT; bundled at `public/licenses/howler-MIT.txt` | Unmodified dependency |

The original sound files are `submit.wav`, `tick.wav`, `move.wav`, `turn.wav`,
`impact.wav`, `blocked.wav`, `laser.wav`, `hit.wav`, `crash.wav`, `respawn.wav`,
`capture.wav`, `victory.wav`, `complete.wav`, and `shield.wav`.

Reproduce them with `python3 scripts/local-dev/generate-audio.py`. The generator
uses fixed seeds, filtered noise, damped metallic modes and short original melodies; it needs no external
samples, network access or Python packages. All files are mono 16-bit PCM WAV at
22,050 Hz. Each cue has a 25 ms tail fade and a maximum peak of 0.7, with per-cue playback gains.
Total uncompressed audio is approximately 166 KiB. A generated
`frontend/public/audio/manifest.json` records each source identifier, duration,
processing and SHA-256 checksum; `audioCues.ts` defines filenames, durations and gains.

## Evaluated sources (not shipped)

- [Kenney Sci-fi Sounds](https://kenney.nl/assets/sci-fi-sounds): CC0 1.0.
  The official archive returned HTTP 403 again during M2 implementation.
- [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds): CC0 1.0.
  The official archive returned HTTP 403 during M2 implementation.
- [Kenney Interface Sounds](https://kenney.nl/assets/interface-sounds): CC0 1.0.
  The official archive returned HTTP 403 during M2 implementation.
  The approved fallback is the original reproducible CC0 palette; no Kenney
  recordings are bundled and no unknown mirror sources were used.
- [Kenney UI Pack – Sci-Fi](https://kenney.nl/assets/ui-pack-sci-fi): CC0 1.0.
  Original SVG gives the board, queue and buttons a consistent industrial style.
- [tsParticles](https://github.com/tsparticles/tsparticles): bounded SVG bursts
  cover the effects without an additional canvas lifecycle; not installed.

## M2 cue palette

Every file below is original Wreckage synthesis, dedicated to CC0 1.0 under
`frontend/public/audio/LICENSE.txt`. Its source filename is
`original-synthesis:<cue>` in `scripts/local-dev/generate-audio.py`. There are no
third-party samples. The WAVs are written directly by the generator; edits and
processing are reproducible from that source.

| Cue / filename | Character | Duration | Gain before master volume |
| --- | --- | --- | --- |
| `submit.wav` | Double mechanical latch | 120 ms | 0.50 |
| `tick.wav` | Quiet low execution clunk | 100 ms | 0.16 |
| `move.wav` | Low motor burst | 180 ms | 0.24 |
| `turn.wav` | Short servo | 160 ms | 0.24 |
| `impact.wav` | Metallic body impact | 240 ms | 0.65 |
| `blocked.wav` | Restrained stop clack | 100 ms | 0.38 |
| `laser.wav` | Short descending discharge | 180 ms | 0.65 |
| `hit.wav` | Bright metallic impact | 200 ms | 0.75 |
| `crash.wav` | Rumble and three debris clicks | 480 ms | 0.65 |
| `respawn.wav` | Motor restart and rising notes | 380 ms | 0.46 |
| `capture.wav` | Three-note checkpoint confirmation | 360 ms | 0.70 |
| `victory.wav` | Four-note finish flourish | 650 ms | 1.00 |
| `complete.wav` | Neutral match-complete confirmation | 400 ms | 0.42 |
| `shield.wav` | Brief protection hum | 280 ms | 0.40 |

### Action-cue gain tuning verification

Slice 1 changes only the laser, hit, capture and victory gains. Relative to the
previous gains, these increase by 2.63, 2.23, 2.92 and 4.44 dB respectively.
Victory has the largest gain and the highest gain-adjusted RMS of the four
existing recordings. All source assets, durations and other cue gains are unchanged.

Verification used the live React presentation and real Howler/Web Audio in
headless Chromium, with deterministic API response fixtures rather than a running
backend. Original gains were served through a temporary browser route for the
baseline. Both versions received the same ordered movement/turn, firing/hit,
checkpoint and winner-finish sequence, plus a dense 20-event tick with overlapping
firing, hits, movement, turns and captures. Browser polling and rendering introduce
small timing differences between captures. The same browser and master volumes
were used; a temporary tap recorded the mixed floating-point signal before output.

| Master volume | Original mixed peak | Tuned mixed peak | Samples exceeding full scale |
| --- | --- | --- | --- |
| 50% | 0.2203 | 0.3498 | 0 in both captures |
| 100% | 0.4661 | 0.6996 | 0 in both captures |

The frontend production build and 29 existing audio-policy/browser checks passed,
covering settings, deduplication, cooldowns, voice limits, readiness/failures,
winner dispatch and real HTML5 fallback. Four temporary live-capture checks and
one finish-recipient check in isolated winner/non-winner browser contexts also
passed. Capture WAVs are available for this workspace session as
`/tmp/wreckage-audio-live-{before,after}-{0.5,1}.wav`; temporary verification scripts
and configuration were not added to the project.

These measurements establish headroom for the tested live sequence, not every
possible mix. A separate synthetic stress mix that starts duplicate firing and
hit waveforms at exactly the same sample exceeded full scale with both the old
and new gains. No global mixing or suppression policy was changed to address that
pre-existing limitation. Human listening, perceived victory impact, audible
distortion and real-device speaker quality remain unverified in this environment.

## Audio behavior

The game preloads local assets without playing them. Trusted pointer, touch-end, click
or keyboard interaction requests audio unlocking. Web Audio readiness follows
the actual context state, and HTML5 fallback elements are primed silently inside
the gesture. Fallback playback reuses one primed element per cue rather than
allocating overlapping, potentially locked elements. Howler's standard
touch/unlock support remains enabled. Sounds do
not wait in a playback backlog: locked, unloaded, failed, hidden or muted cues
are consumed and discarded. Pending starts expire after 150 ms. A failed cue
can be reloaded on a future user gesture, without replaying its old events.
Leaving the game unloads its Howls and clears playback listeners and watchdogs.

Game cues use the M1 event schedule and game/tick/stream/sequence identity.
Submission sounds require an acknowledged request ID. Initial loads, recovery,
skipped ticks, hidden-tab return and loading a finished match remain silent.
A tick delayed more than 150 ms is silent, matching late-event suppression.
Only checkpoint score events produce capture sounds. After final visual playback
settles, any authoritative winning placement selects the existing victory effect
for every connected live observer, including non-winners. It replaces the neutral
completion cue; winnerless matches retain completion. Each finish opportunity is
consumed once even when the audio controller suppresses it. Historical loads,
recovery, hidden-tab return and later settings changes cannot replay it. This
sound-effect timing is separate from background triumph music, which is unchanged.

### Shared victory effect — celebration slice 1

Verification: `npm --prefix frontend run build` and `npm --prefix frontend run
lint` passed. The focused run passed all 22 checks. The broader run passed 117 of
119 selected checks; its two failures were test assertions: a phase test assumed
distinct music file URLs, and a reduced-motion test's polling missed a 180 ms
blocked-impact marker. The phase test now checks playback-entry identity, and the
marker check samples animation frames. Both corrected checks then passed three
consecutive runs each (6 passed). No playback or rendering code changed for those
test corrections.

Commands used with this workspace session's
`/tmp/wreckage-celebration-slice1.config.mjs` (frontend-only server; API fixtures):

```sh
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice1.config.mjs --grep 'finish-audio-policy|shared victory waits|winnerless live finish|pending settled victory|live triumph plays once|blocked live triumph|finish learned|pending triumph|real HTML5 triumph|browser autoplay suspension'
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice1.config.mjs --grep 'audio-policy.spec|presentation-model.spec|music-policy.spec|game-feel.spec|live triumph plays once|blocked live triumph|finish learned|pending triumph|real HTML5 triumph|browser autoplay suspension|shared victory waits|winnerless live finish|pending settled victory|music preferences|blocked preference storage|real HTML5 music loops|music controls remain|running match without|everything fits 320×568|everything fits 568×320'
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice1.config.mjs --grep 'changing reduced motion disables|phase replacements preserve' --repeat-each=3
```

Live finish recognition uses game identity and the snapshot recovery epoch,
independently of whether the final tick animates. An eligible live finish waits
for visual playback to settle before offering exactly one effect to the existing
audio controller. Muted, zero-volume, locked, unavailable or suppressed effects
are consumed without retries. Recovery, hiding the page or leaving during pending
final playback discards that opportunity. Winning-robot animation was added
separately in celebration slice 2 below.

Browser verification uses deterministic API-response fixtures with real Chromium
and production Howler audio. Separate winner and non-winner contexts cover single
and shared wins; native audio starts confirm the unchanged 650 ms victory asset
for both, without the 400 ms completion asset. Winnerless finishes retain exactly
one completion effect. Frame observations check that victory starts after visual
settling while triumph music can start during the final playback.

Additional checks cover blocked audio, duplicate snapshots, historical reloads,
recovery, cancellation while final playback is pending, teardown, preferences and
HTML5 fallback. Tests use the currently configured MP3 music paths; no music code,
assets or playback policies were changed. Finale end checks seek the original
configured asset near its end and exercise real end cleanup rather than waiting
through the whole song. Older browser phase checks tied to removed OGG assets
are outside this selected run; music lifecycle model checks remain included.

Human listening and physical-device audio quality remain unverified. Native
playback and frame observations are integration evidence, not a listening pass.

There are at most eight audible voices and at most two motor voices. Motors are
coalesced per vehicle, cue and tick. Remote motor/impact cues have an 80 ms per-cue
cooldown and 0.55 gain relative to local cues. Local commands, crashes, capture and
victory take precedence over remote sounds. These limits apply only to sound
effects; the separate music channel below does not consume their voices.

The mute button and master-volume slider remain in the game heading. Preferences
are stored in `wreckage-audio` with session-only fallback when storage is blocked.
Default master volume is 50%. Volume changes update active voices immediately;
mute and zero volume stop them. Unmuting never releases earlier sounds.

Automated checks validate cue dispatch, voice policy, readiness/failure handling,
asset integrity and real Chromium Web Audio starts. Manual listening in Firefox,
Safari and on mobile hardware remains part of audio release review; those checks
are needed to assess timbre, fatigue, speaker balance and device-specific unlocking.

## Winning robot celebration — slice 2

Once a finished match's final visual playback has settled, authoritative winning
placements highlight only their currently rendered robots. Historical finished
loads and recovery show the highlight immediately without replaying finish audio.
Winnerless matches and absent winning robots add no celebration visuals.

The robot artwork scales about its cell centre, starting at 120% and continuously
pulsing through 115–125% on a smooth 1,000 ms CSS cycle. It also rocks 15 degrees
to either side of its resting orientation over that same cycle, returning through
neutral without accumulating turns. Shared winners start together. A separate
visual wrapper composes this scale and rocking with the existing
movement, direction, laser-spin and recoil transforms. Cell geometry, labels,
neighbouring robots, board layout and game state remain unchanged. Existing
overlap and board-edge clipping remain acceptable.

Reduced-motion preferences use static 120% enlargement with no rocking or pulse,
including when changed while a celebration is active. Ordinary snapshots retain
the current animation.
Leaving the game removes it; changing match identity remounts the board so no
previous winner animation survives into another match. No animation callback
updates gameplay state. Sound-effect and background-music behavior are unchanged.

All nine focused rendering checks passed using deterministic API-response
fixtures in real Chromium. Frame samples spanning multiple pulse cycles confirmed
the scale range, fixed centres, synchronized shared winners and unchanged losing
robots. Additional checks cover final-playback timing, historical reload and
recovery without audio, reduced-motion changes, absent robots and cleanup on
navigation or match replacement.

`npm --prefix frontend run build` and `npm --prefix frontend run lint` passed.
The broader selected run passed 127 of 128 checks. During the interrupted run,
one test timed out loading its initial game page before reaching any animation
assertions; it had passed in the focused run. The selected regressions include
slice 1 audio, music lifecycle, presentation and responsive-layout coverage.
Older browser phase checks tied to removed OGG files remain outside this selection.
The timed-out case then passed three consecutive reruns (3 passed in 38.4 s),
without any source or test changes.

Commands used with this workspace session's frontend-only fixture runner:

```sh
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice2.config.mjs --grep 'winning robots wait|shared winning robots|historical winning robot|reduced motion shows static|only currently rendered|winner animation is retired'
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice2.config.mjs --grep 'audio-policy.spec|presentation-model.spec|music-policy.spec|game-feel.spec|live triumph plays once|blocked live triumph|finish learned|pending triumph|real HTML5 triumph|browser autoplay suspension|shared victory waits|winnerless live finish|pending settled victory|music preferences|blocked preference storage|real HTML5 music loops|music controls remain|running match without|everything fits 320×568|everything fits 568×320|winning robots wait|shared winning robots|historical winning robot|reduced motion shows static|only currently rendered|winner animation is retired'
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-celebration-slice2.config.mjs --grep 'winning robots wait' --repeat-each=3
```

A focused visual inspection of screenshots at 1280×720, 320×568 and 568×320 found
the enlarged winners in the existing board presentation without page overflow.
Workspace-session screenshots are `/tmp/wreckage-celebration-1280x720.png`,
`/tmp/wreckage-celebration-320x568.png` and
`/tmp/wreckage-celebration-568x320.png`. Animation continuity was checked through
browser frame samples; physical-device viewing and human audio listening remain
unverified.

### Slice 2 re-verification — 2026-11-30

Slice 2 was already implemented in commit `4e16bfa`; inspection against
`docs/plans/slices.md` found no additional implementation changes necessary.
Frontend production build and lint passed again. All 128 selected checks passed
in four single-worker batches: nine winner rendering/lifecycle checks, 62
audio/music/presentation-policy and portrait/landscape responsive checks, 32
game-feel checks, and 25 finish-audio/music browser regressions.

Initial combined attempts were interrupted or unreliable: the single-worker run
terminated before completion, and the four-worker run had three timing-sensitive
failures before losing its reused Vite server, causing connection-refused
failures in the remaining browser checks (76 passed, 52 failed). The successful
batches used a fresh dedicated Vite server on port 15173 for each invocation,
with `reuseExistingServer: false`; no production code or assertions were changed.
The temporary runner is `/tmp/wreckage-celebration-recheck.config.mjs`, using the
same test selection as above, split into the four groups to bound each run.

The focused visual pass inspected newly generated screenshots at 1280×720,
320×568 and 568×320: shared winners stay within the existing board presentation,
with their direction and surrounding layout preserved. Browser frame samples
verify pulse continuity and centering; reduced-motion, historical reload,
recovery, winnerless/absent robots and teardown checks all passed. These checks
use deterministic API-response fixtures, not a manually played backend match.
Interactive manual play, physical-device viewing and human listening were
unavailable; screenshot inspection and automated playback are the evidence here.

## Background music

Running matches loop the track selected from current authoritative flag availability.
The mapping is centralized in `frontend/src/presentation/musicSelection.ts`:

| Available flag | Looping track |
| --- | --- |
| 1 | `01-awakening.ogg` |
| 2 | `02-pursuit.ogg` |
| 3 | `03-conflict.ogg` |
| 4 | `04-reckoning.ogg` |

A live RUNNING → FINISHED transition with at least one authoritative winning
placement offers `05-triumph.ogg` once to every connected observer, including
non-winners and shared winners. The opportunity is consumed before asynchronous
loading or fading, independently of visual playback completion. Mute, zero master
volume, or unavailable browser autoplay permission at that boundary
permanently skips it. Later gestures, unmuting and volume changes never replay it.
Initial or recovered finished snapshots are historical and silent. Recovery to an
ongoing match can still precede a later live finish.

Triumph is non-looping and retires at its natural end. Interrupting it with mute,
zero volume, recovery or navigation cancels it permanently; failed loading or
playback cannot retry it. A new terminal selection replaces pending loop fades
and loads. Finished matches without winners, running matches without available
flags, the lobby and screens outside the game remain silent. All five supplied
OGG files remain unchanged.

Music uses a separate Howler instance with no sound-effect voice allocation or
short-cue watchdog. The existing trusted-gesture listener unlocks both channels.
An eligible loop may start after loading or a successful context resume; callbacks
from a retired request cannot activate old playback. Repeated snapshots and
ownership updates do not restart the loop. A failed asset or rejected play is
isolated from gameplay and sound effects. Failed loops can be retried on a later
gesture; a consumed finale cannot.
Leaving the game releases the music Howl and invalidates pending callbacks.

Phase changes use a 400 ms fade-out followed by a 400 ms fade-in. The old track is
silent and unloaded before the next track starts; loading or browser readiness may
add a silent gap. New phase requests replace pending targets, rather than queueing
intermediate tracks. Volume changes rescale an active fade without restarting the
track or extending its deadline. Mute, zero volume and leaving cancel pending work; finishing replaces loops
with the eligible finale or silence. Fade completions validate both their request and current playback
identity before acting; delayed unlock completion only reconciles the latest
selection in its current game session.

Selections use current server snapshots independently of graphical capture
effects and playback delays. Multiple captures in one snapshot can skip tracks.
Joining or recovering an ongoing match selects its current phase; recovery with
unchanged availability does not restart an already playing loop. Ownership
transfers do not affect selection unless flag availability actually changes.

The shared master control is `Ljudvolym`, alongside one sound on/off button.
There is no independent music slider. Game effects use the full master level
while preserving their authored gains and remote attenuation. Background loops
use 20% of master; ending music uses 100%. Thus 50% master produces channel
levels of 50% effects, 10% background and 50% ending audio; 100% master produces
100%, 20% and 100% respectively. Existing 400 ms fade envelopes multiply these
levels; changing master volume preserves their remaining duration. The outgoing
background loop keeps its 20% ratio while fading into full-level ending music.

Preferences remain in `wreckage-audio` as mute and master volume, defaulting to
sound enabled and 50% master. Existing saved mute/master values are preserved;
legacy `musicVolume` values are ignored, including zero, and removed on save.
Invalid values retain existing validation/clamping and storage failure keeps
preferences session-only. Switching sound off silences all channels without
changing the slider position, including when adjusting the slider while muted.
Mute or zero master retires playback. Restoring audibility may resume the
currently eligible loop without replaying skipped or interrupted finish audio.
The single button and slider fit the heading on narrow and landscape screens.

### Focused mix verification — slice 1

Chromium decoded the original 24-second track and rendered a six-second preview
containing music plus the existing movement, laser, hit, capture and victory cues.
At the default master/music settings, full-track music RMS was 0.01396 after gain,
below each sampled cue's gain-adjusted RMS (the quietest was movement at 0.02436).
The preview's mixed peak was 0.35601 at 50% master, equivalent to 0.71201 at 100%
master with music still at 20%, with no samples exceeding full scale. This is
headroom evidence for that sequence, not a guarantee for every possible mix.

The preview and measurements are available for this workspace session as
`/tmp/wreckage-music-default-mix.wav` and `/tmp/wreckage-music-default-mix.json`.
Human listening, perceived balance and real-device speaker quality remain
unverified; these signal measurements are not a listening pass.

Verification passed: frontend production build and lint; 49 selected music,
sound-effect and responsive browser/policy checks, followed by the additional
running-without-available-flags check (1 passed). Real Chromium playback continued
beyond the supplied track's 24-second end, with no duplicate music source starts.
Real HTML5 fallback looping, mute/zero-volume recovery and screen cleanup also
passed. Other checks cover legacy/malformed/blocked preferences, failed files,
retired callbacks, independent controls and the existing sound-effect policies.
The separate default-mix measurement check passed as well. Browser game state was
provided by deterministic API-response fixtures; no backend or game-rule changes
were required. Temporary runner configuration is at
`/tmp/wreckage-music-slice1.config.mjs` for this workspace session.

### Progressive soundtrack verification — slice 2

Frontend production build, lint and all 65 selected music, sound-effect and
responsive checks passed. The runner configuration for this workspace session is
`/tmp/wreckage-music-slice2.config.mjs`. Browser game states come from deterministic
API-response fixtures; the checks play the unmodified supplied OGG files through
real Howler Web Audio and HTML5 audio.

Two isolated player contexts followed all four flag phases. Sampled playback gains
showed fade-out/fade-in ramps, and native source start/stop auditing found at most
one active music source. A new observer joined the fourth phase directly. Ordinary
refreshes and an ownership-transfer event left the current loop running without
restarting it. HTML5 fallback also maintained at most one audible music track.

Controlled-clock and injected-timer checks cover replacement during fade-out and
fade-in, skipped intermediate phases, cancelled callbacks, volume changes without
extended fade deadlines, mute/zero-volume cancellation and terminal teardown.
Additional browser checks cover delayed loads, a deliberately delayed audio-context
unlock, unavailable later assets, initial loading in a later phase and recovery
with both unchanged and advanced availability. Finished states remain silent;
no triumph playback was added. All five supplied music checksums are unchanged.

Human listening, musical continuity on physical speakers and device-specific
playback behaviour remain unverified. Playback/gain/source measurements do not
establish subjective audio quality.

### Live finale verification — slice 3

`npm --prefix frontend run build` and `npm --prefix frontend run lint` passed.
All 85 selected Chromium checks passed (4.4 minutes), using this workspace's
`/tmp/wreckage-music-slice3.config.mjs`:

```sh
npm --prefix acceptance-tests test -- --config=/tmp/wreckage-music-slice3.config.mjs --grep 'music-policy.spec|audio-policy.spec|background-music.spec|audio preferences|audio settings|M2:|10×10, 10 players: everything fits 320×568|10×10, 10 players: everything fits 568×320'
```

All five original OGG checksums still match the pre-implementation files.

The focused integration pass uses deterministic API-response game fixtures with
real Chromium, production Howler playback and the original supplied audio files.
Separate winner/non-winner browser contexts exercise both single and shared wins,
including the existing 650 ms winner victory cue and 400 ms non-winner completion
cue. Music playback is independent of those sound-effect recipients.

Coverage includes natural triumph completion, duplicate snapshots, later controls
and gestures, historical reloads, recovery, blocked live finishes (mute, each zero
volume and unavailable autoplay), delayed audio-context resume, obsolete phase
loads, failed or cancelled finale loads, and leaving during audible triumph.
Injected timers additionally exercise terminal replacement during both fade
stages and late load/play/end callbacks. Real HTML5 fallback exercises non-looping
playback and permanent retirement. Prior-slice music, audio-policy and responsive
regressions remain included.

Human listening, perceived musical continuity and physical speaker quality could
not be verified in this environment. Native playback observations and gain/source
checks are integration evidence, not a human listening pass. Backend rules and
production infrastructure were unchanged.
