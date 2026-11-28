import type { PlayerGame } from '../types/game'
import { flagOwnership } from '../components/flagOwnership'

export const loopMusicFiles = {
  1: '/audio/music/01-awakening.ogg',
  2: '/audio/music/02-pursuit.ogg',
  3: '/audio/music/03-conflict.ogg',
  4: '/audio/music/04-reckoning.ogg',
} as const
export type LoopMusicTrack = keyof typeof loopMusicFiles
export type MusicSelection = { gameId: string; track: LoopMusicTrack }

/** Only authoritative status and ownership select loops. Finished matches remain silent in slice 2. */
export function selectMusic(view: Pick<PlayerGame, 'id' | 'status' | 'board' | 'players'>): MusicSelection | null {
  if (view.status !== 'RUNNING') return null
  const flag = flagOwnership(view.board, view.players).find(flag => flag.available)
  if (!flag || !Object.hasOwn(loopMusicFiles, flag.order)) return null
  return { gameId: view.id, track: flag.order as LoopMusicTrack }
}
