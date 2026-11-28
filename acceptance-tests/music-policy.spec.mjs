import { expect, test } from '@playwright/test'
import { createMusicChannel, basicMusicFile } from '../frontend/src/presentation/musicChannel.ts'

function fixture({ loaded = true, webAudio = true } = {}) {
  const sounds=[]
  const context={state:'running',resume:async()=>{context.state='running'}}
  const channel=createMusicChannel({usingWebAudio:()=>webAudio,context:()=>webAudio?context:null,create(options){
    const sound={options,status:loaded?'loaded':'loading',plays:0,volumes:[],unloads:0,
      state(){return sound.status},play(){return ++sound.plays},
      volume(value,id){sound.volumes.push({value,id});return sound},
      unload(){sound.unloads++;sound.status='unloaded';return null},
      emit(event,id=1){if(event==='load')sound.status='loaded';options[`on${event}`]?.(id)},
    }
    sounds.push(sound);return sound
  }})
  return {channel,sounds,context,get sound(){return sounds.at(-1)}}
}

test('music preloads silently, loops independently and never restarts on repeated selection or volume changes',()=>{
  const f=fixture()
  f.channel.setMatch('game')
  expect(f.sound.options).toMatchObject({src:[basicMusicFile],loop:true,autoplay:false,volume:0,pool:1})
  expect(f.sound.plays).toBe(0)
  f.sound.emit('load');expect(f.sound.plays).toBe(0)
  f.channel.unlock();expect(f.sound.plays).toBe(1)
  f.sound.emit('play');expect(f.sound.volumes.at(-1).value).toBeCloseTo(.1)
  f.channel.configure({muted:false,volume:.25,musicVolume:.4})
  expect(f.sound.volumes.at(-1).value).toBeCloseTo(.1)
  f.channel.configure({muted:false,volume:1,musicVolume:.4})
  expect(f.sound.volumes.at(-1).value).toBeCloseTo(.4)
  f.channel.setMatch('game');f.channel.unlock();f.sound.emit('load')
  expect(f.sounds).toHaveLength(1);expect(f.sound.plays).toBe(1)
  f.channel.dispose();expect(f.sound.unloads).toBe(1)
})

test('pending starts use the latest gain; mute and both zero-volume controls retire stale playback',()=>{
  for(const settings of [{muted:true,volume:.5,musicVolume:.2},{muted:false,volume:0,musicVolume:.2},{muted:false,volume:.5,musicVolume:0}]){
    const f=fixture()
    f.channel.setMatch('game');f.channel.unlock()
    const old=f.sound
    f.channel.configure({muted:false,volume:.4,musicVolume:.3})
    expect(old.volumes).toHaveLength(0)
    f.channel.configure(settings)
    expect(old.unloads).toBe(1)
    old.emit('play');old.emit('load');old.emit('unlock')
    expect(old.volumes).toHaveLength(0)
    f.channel.configure({muted:false,volume:.4,musicVolume:.3})
    expect(f.sounds).toHaveLength(2)
    f.sound.emit('play');expect(f.sound.volumes.at(-1).value).toBeCloseTo(.12)
    f.channel.dispose()
  }
})

test('late loads and play callbacks cannot revive a finished, replaced or disposed match',()=>{
  for(const end of ['finish','replace','dispose']){
    const f=fixture({loaded:false})
    f.channel.setMatch('first');f.channel.unlock()
    const old=f.sound
    if(end==='finish')f.channel.setMatch(null)
    else if(end==='replace')f.channel.setMatch('second')
    else {f.channel.dispose();f.channel.setMatch('second')}
    old.emit('load');old.emit('unlock');old.emit('play')
    expect(old.plays).toBe(0);expect(old.volumes).toHaveLength(0)
    if(end!=='finish'){
      const current=f.sound
      current.emit('load')
      expect(current.plays).toBe(end==='dispose'?0:1)
      f.channel.unlock();expect(current.plays).toBe(1)
    }
    f.channel.dispose()
  }
})

test('a delayed audio-context resume cannot start music after teardown or bypass a fresh gesture',async()=>{
  const f=fixture()
  let resume
  f.context.state='suspended'
  f.context.resume=()=>new Promise(resolve=>{resume=()=>{f.context.state='running';resolve()}})
  f.channel.setMatch('first');f.channel.unlock()
  const old=f.sound
  f.channel.dispose();f.channel.setMatch('second')
  resume();await Promise.resolve()
  expect(old.plays).toBe(0);expect(f.sound.plays).toBe(0)
  f.channel.unlock();expect(f.sound.plays).toBe(1)
  f.channel.dispose()
})

test('failed assets and play errors wait for another gesture rather than retrying on snapshots',()=>{
  for(const error of ['loaderror','playerror']){
    const f=fixture()
    f.channel.setMatch('game');f.channel.unlock()
    const old=f.sound;old.emit(error)
    f.channel.setMatch('game');f.channel.configure({muted:false,volume:.7,musicVolume:.2})
    expect(f.sounds).toHaveLength(1)
    old.emit('load');old.emit('unlock');old.emit('play')
    expect(old.volumes).toHaveLength(0)
    f.channel.unlock();expect(f.sounds).toHaveLength(2)
    f.sound.emit('play');expect(f.sound.volumes.at(-1).value).toBeCloseTo(.14)
    f.channel.dispose()
  }
})

test('HTML5 music starts on a gesture, without requiring Web Audio or consuming effect voices',()=>{
  const f=fixture({webAudio:false})
  f.channel.setMatch('game');expect(f.sound.plays).toBe(0)
  f.channel.unlock();f.sound.emit('play')
  expect(f.sound.options.loop).toBe(true)
  expect(f.sound.volumes).toEqual([{value:.1,id:1}])
  f.channel.setMatch(null);expect(f.sound.unloads).toBe(1)
})

test('invalid gains are bounded and constructor errors do not escape music configuration',()=>{
  const f=fixture()
  f.channel.configure({muted:false,volume:NaN,musicVolume:.2});f.channel.setMatch('game');f.channel.unlock()
  expect(f.sounds).toHaveLength(0)
  f.channel.configure({muted:false,volume:2,musicVolume:3});f.sound.emit('play')
  expect(f.sound.volumes.at(-1).value).toBe(1)
  f.channel.dispose()
  const broken=createMusicChannel({create(){throw new Error('unavailable')},usingWebAudio:()=>true,context:()=>null})
  expect(()=>{broken.setMatch('game');broken.unlock();broken.dispose()}).not.toThrow()
})
