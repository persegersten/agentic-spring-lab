# Progressive background music — slice plan

Source: [Progressive background music](../dev/idea7.md), including the accepted
final decisions now integrated into its requirements. All three slices remain
in scope and retain their original priority order. This document plans the work;
it does not authorize implementation, commits or deployment.

## Shared constraints and approach

Use the five supplied OGG files in `frontend/public/audio/music/`, without editing
or producing music. Add a separate music channel using existing Howler technology
and the existing trusted-gesture handling. The sound-effect adapter intentionally
discards unavailable cues and applies short-duration watchdogs; do not route loops
through it or consume its voices. Preserve sound-effect assets, recipients,
cooldowns, suppression, gains, priorities and mute/master-volume behaviour.

Keep music selection and playback lifecycle independently testable. Retain the
latest desired selection separately from actual playback. Check the current
request identity in load, unlock, play and fade callbacks; disposing the channel
or replacing a request invalidates its outstanding work. Keep at most one music
track audible. Missing/failed files and rejected playback remain cosmetic failures.
Do not change game rules, backend/API contracts, event processing, tick timing,
graphical presentation timing or existing victory sound-effect behaviour.

The completed feature uses this precedence: live finished match with at least one
winner offers triumph once to all connected observers; finished without winners
is silent; a running match selects its first available flag's track; running with
no available flags, lobby and outside-game screens are silent. An initial or
recovered finished snapshot is historical and never offers triumph.

Preserve supplied track identity across ordinary snapshots and ownership
transfers. Never infer phase changes from transient capture effects or robots'
positions. A skipped triumph is not a desired loop waiting to become audible.

## Ordered slices

1. **Basic background music with independent volume**
   - **What changes:** During a running match with an available flag, track 1 loops on the separate channel, controlled by existing master volume/mute and a new independent persisted music-volume control defaulting to 20%; leaving or finishing the game stops music.
   - **How to verify manually:** Open a local running game in a fresh browser context. Before a trusted interaction, confirm autoplay restrictions are respected; click a game control and hear track 1 start, then remain looping past its end. Adjust music volume to zero and confirm gameplay sound effects still play. Restore music volume, adjust master volume, and toggle mute to confirm both channels follow the master controls. Reload and confirm all preferences persist. In browser developer tools, set the existing `wreckage-audio` preference to `{"muted":true,"volume":0.23}`, reload, and confirm mute/master volume are preserved while music defaults to 20%. Repeat with malformed preferences and blocked local storage to confirm usable defaults and the existing session fallback. Observe repeated snapshots without a new start; navigate away and finish a match to confirm playback stops. Make track 1 unavailable through browser request interception and confirm commands and sound effects still work. Perform a focused listening check with gameplay effects at matched master volume, recording what was actually heard and any listening checks unavailable in the environment.
   - **What it deliberately does not do yet:** No phase-specific tracks 2–4, inter-track fades or triumph; finished matches remain silent until slice 3 adds the live finale.

   Implementation work includes the injectable music channel, safe teardown and
   callback invalidation, integration with the existing trusted-gesture listener,
   preference migration/defaulting, and an accessibly named music slider in the
   existing controls. Effective music volume scales with both master and music
   volume; zero/mute and leaving the screen cannot release stale pending starts.
   Ordinary volume changes update playback without unnecessary track restarts.
   Keep the existing master control's identity and semantics intact.

   Verify with meaningful channel lifecycle tests, browser unlock/loop tests,
   settings migration/storage-failure checks and existing audio-policy regressions.
   Include cleanup under React mount/unmount cycles and real Howler/browser
   playback. Run the frontend build and lint. Record executed commands/results;
   signal measurements alone must not be described as a human listening pass.

2. **Progressive soundtrack with replaceable transitions**
   - **What changes:** Running matches select tracks 1–4 from current authoritative flag availability, using a short fade-out followed by fade-in; newer selections replace pending transitions and reconnects resume the current running phase.
   - **How to verify manually:** Open the same local match in two separate browser contexts and unlock audio in each. Capture successive flags and hear the corresponding supplied tracks. Verify old music fades out before the new track becomes audible, using approximately 800 ms total as the starting value. Exercise two captures in one tick and confirm only the latest phase's track is selected. Trigger another phase change while a fade or asset load is pending and confirm the obsolete callback never starts its track. Perform a supported ownership transfer and ordinary refreshes without changing availability; confirm neither restarts music. Join and reconnect during an ongoing later phase and confirm that phase's track starts after playback is permitted. Test a running snapshot with no available flags, and finish or leave during a pending transition: no obsolete running track may start. Intercept a later track's request to fail and confirm gameplay and effects continue. Use deterministic browser fixtures for cases unavailable through ordinary play and explicitly identify those cases in the results.
   - **What it deliberately does not do yet:** No triumph playback, beat matching, crossfades with two audible tracks, client synchronization or sound-effect policy changes.

   Centralize phase-to-file mapping using authoritative status, checkpoint order
   and ownership. Integrate music selection with the current game snapshot and
   recovery lifecycle, independently of visual playback delays. Keep transitions
   cancellable and sequential, rather than queuing intermediate phases. Looping
   music that was blocked may start later only if its phase is still current.
   Test request replacement during fade-out, fade-in, delayed load and delayed
   browser unlock; teardown, volume changes and failure must also invalidate or
   safely update the relevant work. Finished state stops loops in this slice;
   finale selection is added in slice 3. Preserve the slice 1 controls and defaults.

   Run focused selection/transition model tests, real browser checks in separate
   player contexts, existing audio regressions, frontend build and lint. Preserve
   coverage for direct loading, recovery, duplicate snapshots and HTML5 fallback.

3. **One-shot live match finale**
   - **What changes:** A live transition to a finished match with one or more authoritative winners offers track 5 once to every connected observer; blocked opportunities and historical finishes stay silent permanently.
   - **How to verify manually:** Finish an unlocked, audible match while observing both a winner's and a non-winner's browser; hear triumph once in both. Repeat with shared winners. Let triumph reach its end, then refresh state and adjust controls without restarting it. In separate runs, finish while muted, with music volume zero, with master volume zero, and before browser autoplay is unlocked. Afterwards unmute, raise volumes and perform a trusted gesture: triumph must remain skipped. Reload or reconnect to the completed match and confirm no celebration replays. Use a deterministic finished snapshot without winning placements to verify silence. Finish while a phase fade or load is pending and confirm the terminal state supersedes it. Leave during triumph and confirm cleanup. Check that the existing winner-only victory effect and other players' existing completion effects retain their original recipients and policies.
   - **What it deliberately does not do yet:** No deferred celebration, replay button, new winner rules, sound-effect ducking or altered graphical/gameplay timing.

   Consume the opportunity at the authoritative live finish boundary before
   asynchronous playback work. Check mute, effective music volume and autoplay
   eligibility there; blocked triumph is consumed, not queued. Initial finished
   state and finishes learned through recovery do not count as live boundaries.
   Keep consumption associated with the current game lifecycle so duplicate
   snapshots, natural track completion and later gestures cannot replay it.
   Superseded load/play/fade callbacks cannot activate old music. A terminal state
   with no winners selects silence; shared winners qualify for all connected
   observers. Do not wait for visual playback completion to infer the phase.

   Add deterministic once-only/blocked-finish tests and browser integration tests
   for winners, non-winners, shared wins, initial finished loads, recovery,
   pending-transition replacement and teardown. Re-run relevant sound-effect and
   prior-slice regressions, frontend build and lint. Complete one focused listening
   and integration pass across the finished feature; report unavailable checks.

## The riskiest slice

Slice 2 is most likely to overrun because asynchronous loading, trusted browser
unlock and two-stage fades can finish after a newer authoritative selection.
Real browser fallback adds another source of delayed starts. Test stale callbacks
as soon as transition code is added, rather than treating races as a final polish
task.

Keep slice 2 second, respecting the approved order. Slice 1 first proves the real
assets, looping playback, controls, browser unlock and cleanup. Its request
invalidation provides the foundation for safe transitions without making a
non-demoable setup slice. Slice 3 then adds a consumed one-shot opportunity on
top of the proven channel, rather than treating triumph as another resumable loop.

## What is not in any slice

No accepted requirement is deferred beyond the three slices. Preserve all settled
product decisions; remaining gain, fade, implementation and control-placement
details are delegated to the developer.

Excluded: music generation/editing, external music searches or streaming,
instrumental layers/adaptive orchestration, beat or browser synchronization,
new dependencies/frameworks, game rules, backend/API redesign, sound-effect
redesign, dynamic ducking, sound-effect priority/voice-limit changes and gameplay
or graphical timing changes. Do not implement, commit, deploy or modify supplied
audio files as part of this planning task.
