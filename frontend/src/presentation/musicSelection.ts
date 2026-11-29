import type { PlayerGame } from '../types/game'
import { flagOwnership } from '../components/flagOwnership'

export const loopMusicFiles = {
  1: '/audio/music/ElevenLabs_Continuous_industrial_factory_ambience,_heavy_machinery_running_in_the_background,_deep_mechanical_h.mp3',
  2: '/audio/music/ElevenLabs__Distant_construction_site_ambience,_soft_idling_of_heavy_machinery,_low_hum_of_diesel_engines,_gent.mp3',
  3: '/audio/music/ElevenLabs_Continuous_industrial_factory_ambience,_heavy_machinery_running_in_the_background,_deep_mechanical_h.mp3',
  4: '/audio/music/ElevenLabs_Industrial_factory_background_ambiance_Constant_low_hum_of_heavy_machines_Metallic_clanks,_hissing.mp3',
} as const
export type LoopMusicTrack = keyof typeof loopMusicFiles
export type MusicSelection = { gameId: string; track: LoopMusicTrack }
export const triumphMusicFile = '/audio/music/kmacleod-bit-bit-loop-127680.mp3'
export type MusicState = { gameId: string; status: PlayerGame['status']; track: LoopMusicTrack | null; hasWinners: boolean; recoveryEpoch: number }

/** Only authoritative status and ownership select loops; finale eligibility is a separate live boundary. */
export function selectMusic(view: Pick<PlayerGame, 'id' | 'status' | 'board' | 'players'>): MusicSelection | null {
  if (view.status !== 'RUNNING') return null
  const flag = flagOwnership(view.board, view.players).find(flag => flag.available)
  if (!flag || !Object.hasOwn(loopMusicFiles, flag.order)) return null
  return { gameId: view.id, track: flag.order as LoopMusicTrack }
}

export function musicStateFor(view: Pick<PlayerGame, 'id' | 'status' | 'board' | 'players' | 'placements'>, recoveryEpoch = 0): MusicState {
  return { gameId: view.id, status: view.status, track: selectMusic(view)?.track ?? null,
    hasWinners: view.placements?.some(placement => placement.winner) ?? false, recoveryEpoch }
}
