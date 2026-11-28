import type { Howl, HowlOptions } from 'howler'
import type { AudioSettings } from './audioController'

export type MusicSettings = AudioSettings & { musicVolume: number }
type Sound = Pick<Howl, 'state' | 'play' | 'volume' | 'unload'>
type Environment = {
  create(options: HowlOptions): Sound
  usingWebAudio(): boolean
  context(): Pick<AudioContext, 'state' | 'resume'> | null
}
type Entry = { sound: Sound | null; id: number | null; pending: boolean; started: boolean }

export const basicMusicFile = '/audio/music/01-awakening.ogg'

/** One loop, separate from sound-effect voices. Callbacks may only act on the current entry. */
export function createMusicChannel(environment: Environment) {
  let settings: MusicSettings = { muted: false, volume: .5, musicVolume: .2 }
  let match: string | null = null
  let current: Entry | null = null
  let gestureSeen = false
  let failed = false
  let generation = 0
  const gain = () => settings.muted ? 0 : settings.volume * settings.musicVolume
  const clamp = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0

  function discard() {
    const entry = current
    current = null
    generation++
    try { entry?.sound?.unload() } catch { /* Music failure must not affect gameplay. */ }
  }
  function fail(entry: Entry) {
    if (current !== entry) return
    failed = true
    discard()
  }
  function reconcile() {
    if (!match || gain() === 0) { if (current) discard(); return }
    if (failed) return
    if (!current) {
      const entry: Entry = { sound: null, id: null, pending: false, started: false }
      current = entry
      try {
        entry.sound = environment.create({ src: [basicMusicFile], loop: true, autoplay: false,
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
            entry.id = id; entry.pending = false; entry.started = true
            try { entry.sound?.volume(gain(), id) } catch { fail(entry) }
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
      try { entry.sound.volume(gain(), entry.id!) } catch { fail(entry) }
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
    setMatch(id: string | null) {
      if (match === id) return
      discard(); match = id; failed = false
      reconcile()
    },
    configure(next: MusicSettings) {
      settings = { muted: next.muted, volume: clamp(next.volume), musicVolume: clamp(next.musicVolume) }
      reconcile()
    },
    unlock() {
      gestureSeen = true
      failed = false
      // Create the current Howl inside the gesture when it has not been preloaded.
      reconcile()
      const context = environment.usingWebAudio() ? environment.context() : null
      if (context && context.state !== 'running' && context.state !== 'closed') {
        const request = generation
        try {
          void context.resume().then(() => { if (request === generation && gestureSeen) reconcile() }).catch(() => {})
        } catch { /* A later trusted gesture may retry the current loop. */ }
      }
    },
    dispose() {
      match = null; gestureSeen = false; failed = false
      discard()
    },
  }
}
