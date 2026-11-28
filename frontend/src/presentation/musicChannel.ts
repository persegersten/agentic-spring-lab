import type { Howl, HowlOptions } from 'howler'
import type { AudioSettings } from './audioController'
import { loopMusicFiles, type LoopMusicTrack } from './musicSelection'

export type MusicSettings = AudioSettings & { musicVolume: number }
type Sound = Pick<Howl, 'state' | 'play' | 'volume' | 'fade' | 'unload'>
type Environment = {
  create(options: HowlOptions): Sound
  usingWebAudio(): boolean
  context(): Pick<AudioContext, 'state' | 'resume'> | null
}
type Timers = { now(): number; set(callback: () => void, delay: number): number; clear(id: number): void }
type Fade = { kind: 'in' | 'out'; from: number; to: number; at: number; until: number; timer: number }
type Entry = { sound: Sound | null; id: number | null; pending: boolean; started: boolean; track: LoopMusicTrack; fadeIn: boolean; level: number; fade: Fade | null }

export const basicMusicFile = loopMusicFiles[1]
export const musicFadeMs = 400

/** One loop, separate from sound-effect voices. Callbacks may only act on the current entry. */
export function createMusicChannel(environment: Environment, timers: Timers = {
  now: () => performance.now(), set: (callback, delay) => globalThis.setTimeout(callback, delay), clear: id => globalThis.clearTimeout(id),
}) {
  let settings: MusicSettings = { muted: false, volume: .5, musicVolume: .2 }
  let match: string | null = null
  let track: LoopMusicTrack = 1
  let fadeIn = false
  let current: Entry | null = null
  let gestureSeen = false
  let failed = false
  let generation = 0
  // Unlock completion belongs to the game session and reconciles its latest phase.
  let session = 0
  const gain = () => settings.muted ? 0 : settings.volume * settings.musicVolume
  const clamp = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0

  function discard() {
    const entry = current
    current = null
    generation++
    if (entry?.fade) timers.clear(entry.fade.timer)
    try { entry?.sound?.unload() } catch { /* Music failure must not affect gameplay. */ }
  }
  function fail(entry: Entry) {
    if (current !== entry) return
    const superseded = entry.track !== track
    failed = !superseded
    discard()
    if (superseded) reconcile()
  }
  function fadeLevel(entry: Entry) {
    // Normalize the envelope so changing either volume can preserve the fade deadline.
    const fade = entry.fade
    if (!fade) return entry.level
    const progress = Math.max(0, Math.min(1, (timers.now() - fade.at) / (fade.until - fade.at)))
    return fade.from + (fade.to - fade.from) * progress
  }
  function transition(entry: Entry, kind: Fade['kind'], until = timers.now() + musicFadeMs) {
    if (!entry.sound || entry.id === null) return
    const level = fadeLevel(entry)
    if (entry.fade) timers.clear(entry.fade.timer)
    const request = generation
    const fade: Fade = { kind, from: level, to: kind === 'out' ? 0 : 1, at: timers.now(), until, timer: 0 }
    entry.fade = fade; entry.level = level
    const complete = () => {
      if (current !== entry || entry.fade !== fade || generation !== request) return
      entry.fade = null; entry.level = fade.to
      try { entry.sound!.volume(fade.to * gain(), entry.id!) } catch { fail(entry); return }
      if (kind === 'out') { discard(); reconcile() }
    }
    try {
      // volume() cancels Howler's previous ramp. Its fade events never select tracks.
      entry.sound.volume(level * gain(), entry.id)
      const remaining = Math.max(0, until - timers.now())
      if (remaining === 0) { complete(); return }
      entry.sound.fade(level * gain(), fade.to * gain(), remaining, entry.id)
      fade.timer = timers.set(complete, remaining)
    } catch { fail(entry) }
  }
  function reconcile() {
    if (!match || gain() === 0) { if (current) discard(); return }
    if (failed) return
    if (current && current.track !== track) {
      if (current.started) {
        if (current.fade?.kind !== 'out') transition(current, 'out')
        return
      }
      discard()
    }
    if (!current) {
      const entry: Entry = { sound: null, id: null, pending: false, started: false, track, fadeIn,
        level: 0, fade: null }
      current = entry
      try {
        entry.sound = environment.create({ src: [loopMusicFiles[entry.track]], loop: true, autoplay: false,
          preload: true, volume: 0, pool: 1,
          onload: () => { if (current === entry) reconcile() },
          onunlock: () => { if (current === entry) reconcile() },
          onloaderror: () => fail(entry), onplayerror: () => fail(entry),
          onplay: id => {
            if (current !== entry) {
              try { entry.sound?.unload() } catch { /* Ignore retired playback. */ }
              return
            }
            if (!match || gain() === 0 || !gestureSeen) { discard(); return }
            // Howler also emits play at loop boundaries; do not reset an active fade.
            if (entry.started) return
            entry.id = id; entry.pending = false; entry.started = true
            fadeIn = false
            if (entry.fadeIn) transition(entry, 'in')
            else {
              entry.level = 1
              try { entry.sound?.volume(gain(), id) } catch { fail(entry) }
            }
          },
        })
        // A constructor can report failure synchronously before returning its handle.
        if (current !== entry) { entry.sound.unload(); return }
      } catch { fail(entry); return }
    }
    const entry = current
    if (!entry?.sound || !gestureSeen || entry.sound.state() !== 'loaded') return
    if (environment.usingWebAudio() && environment.context()?.state !== 'running') return
    if (entry.started) {
      if (!entry.fade) try { entry.sound.volume(gain(), entry.id!) } catch { fail(entry) }
    } else if (!entry.pending) {
      // Start silently; apply current gain only after Howler confirms playback.
      entry.pending = true
      try {
        const id = entry.sound.play()
        if (typeof id !== 'number') { fail(entry); return }
        if (current === entry) entry.id = id
      } catch { fail(entry) }
    }
  }
  return {
    setMatch(id: string | null, nextTrack: LoopMusicTrack = 1) {
      if (match === id && track === nextTrack) return
      const sameMatch = match !== null && match === id
      generation++
      if (!sameMatch) { session++; discard() }
      match = id; track = nextTrack; failed = false; fadeIn = sameMatch
      if (current?.started && sameMatch) {
        if (current.track === track) { fadeIn = false; transition(current, 'in') }
        else transition(current, 'out', current.fade?.kind === 'out' ? current.fade.until : undefined)
        return
      }
      reconcile()
    },
    configure(next: MusicSettings) {
      settings = { muted: next.muted, volume: clamp(next.volume), musicVolume: clamp(next.musicVolume) }
      if (gain() > 0 && current?.fade) {
        transition(current, current.fade.kind, current.fade.until)
        return
      }
      reconcile()
    },
    unlock() {
      gestureSeen = true
      failed = false
      // Create the current Howl inside the gesture when it has not been preloaded.
      reconcile()
      const context = environment.usingWebAudio() ? environment.context() : null
      if (context && context.state !== 'running' && context.state !== 'closed') {
        const request = session
        try {
          void context.resume().then(() => { if (request === session && gestureSeen) reconcile() }).catch(() => {})
        } catch { /* A later trusted gesture may retry the current loop. */ }
      }
    },
    dispose() {
      match = null; gestureSeen = false; failed = false; fadeIn = false; session++
      discard()
    },
  }
}
