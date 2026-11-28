import { useEffect, useLayoutEffect, useState } from 'react'
import { gameAudio } from '../presentation/audio'
import { gameMusic } from '../presentation/music'
import type { MusicSettings } from '../presentation/musicChannel'
import type { MusicState } from '../presentation/musicSelection'
import { Icon } from './Icon'

function load(): MusicSettings {
  try {
    const value = JSON.parse(localStorage.getItem('wreckage-audio') ?? 'null')
    if (typeof value?.muted === 'boolean' && Number.isFinite(value?.volume)) return {
      muted: value.muted, volume: Math.max(0, Math.min(1, value.volume)),
      musicVolume: Number.isFinite(value.musicVolume) ? Math.max(0, Math.min(1, value.musicVolume)) : .2,
    }
  } catch { /* Storage can be unavailable. */ }
  return { muted: false, volume: .5, musicVolume: .2 }
}
export function AudioControls({ musicState }: { musicState: MusicState }) {
  const [settings, setSettings] = useState(load)
  useLayoutEffect(() => {
    gameAudio.configure(settings)
    gameMusic.configure(settings)
    try { localStorage.setItem('wreckage-audio', JSON.stringify(settings)) } catch { /* Session-only preferences. */ }
  }, [settings])
  const { gameId, status, track, hasWinners, recoveryEpoch } = musicState
  useLayoutEffect(() => { gameMusic.observeMatch({ gameId, status, track, hasWinners, recoveryEpoch }) },
    [gameId, status, track, hasWinners, recoveryEpoch])
  useEffect(() => {
    gameAudio.prepare()
    const unlock = (event: Event) => { if (event.isTrusted) { gameAudio.unlock(); gameMusic.unlock() } }
    const events = ['pointerdown', 'touchend', 'click', 'keydown'] as const
    for (const event of events) window.addEventListener(event, unlock)
    return () => {
      for (const event of events) window.removeEventListener(event, unlock)
      gameAudio.dispose()
      gameMusic.dispose()
    }
  }, [])
  return <div className="audio-controls">
    <button className="secondary" aria-label={settings.muted ? 'Slå på ljud' : 'Stäng av ljud'} aria-pressed={settings.muted}
      onClick={() => setSettings(old => ({ ...old, muted: !old.muted }))}><Icon name={settings.muted ? 'muted' : 'sound'} /></button>
    <label><span className="visually-hidden">Ljudvolym</span><input aria-label="Ljudvolym" type="range" min="0" max="100" value={Math.round(settings.volume * 100)}
      onChange={e => setSettings(old => ({ ...old, volume: Number(e.target.value) / 100 }))} /></label>
    <label className="music-volume"><span>Musik</span><input aria-label="Musikvolym" type="range" min="0" max="100" value={Math.round(settings.musicVolume * 100)}
      onChange={e => setSettings(old => ({ ...old, musicVolume: Number(e.target.value) / 100 }))} /></label>
  </div>
}
