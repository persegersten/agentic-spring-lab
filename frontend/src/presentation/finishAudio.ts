import type { PlayerGame } from '../types/game'

type FinishState = {
  gameId: string; status: PlayerGame['status']; recoveryEpoch: number
  hasWinners: boolean; settled: boolean; visible: boolean
}
type FinishCue = 'victory' | 'complete'

/** One live finish opportunity, consumed even when the audio controller suppresses it. */
export function createFinishAudio() {
  let previous: FinishState | null = null
  let finished = false
  let pending: FinishCue | null = null
  return {
    cancel() { pending = null },
    observe(next: FinishState): FinishCue | null {
      const sameGame = previous?.gameId === next.gameId
      const recovered = sameGame && previous?.recoveryEpoch !== next.recoveryEpoch
      if (!sameGame) { finished = false; pending = null }
      if (recovered || !next.visible) pending = null
      if (next.status === 'FINISHED' && !finished) {
        finished = true
        if (sameGame && !recovered && previous?.status === 'RUNNING' && next.visible) {
          pending = next.hasWinners ? 'victory' : 'complete'
        }
      }
      previous = next
      if (next.status !== 'FINISHED') { pending = null; return null }
      if (!next.settled || !next.visible) return null
      const cue = pending
      pending = null
      return cue
    },
  }
}
