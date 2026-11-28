import { Howl, Howler } from 'howler'
import { createMusicChannel } from './musicChannel'

export const gameMusic = createMusicChannel({
  create: options => new Howl(options),
  usingWebAudio: () => Howler.usingWebAudio,
  context: () => Howler.ctx ?? null,
})
