import type { PlayerGame } from '../types/game'
import { flagOwnership } from '../components/flagOwnership'

export const loopMusicFiles = {
  1: '/audio/music/echobrainz-8bit-warriors-626111.mp3',
  2: '/audio/music/djartmusic-the-return-of-the-8-bit-era-301292.mp3',
  3: '/audio/music/monume-8-bit-retro-629800.mp3',
  4: '/audio/music/moodmode-game-8-bit-on-278083.mp3',
} as const
export type LoopMusicTrack = keyof typeof loopMusicFiles
export type MusicSelection = { gameId: string; track: LoopMusicTrack }
export const triumphMusicFile = '/audio/music//audio/music/kmacleod-bit-bit-loop-127680.mp3'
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
