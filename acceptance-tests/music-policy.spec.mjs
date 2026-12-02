import { expect, test } from '@playwright/test'
import { createMusicChannel, basicMusicFile } from '../frontend/src/presentation/musicChannel.ts'
import { loopMusicFiles, selectMusic, musicStateFor, triumphMusicFile } from '../frontend/src/presentation/musicSelection.ts'

function fixture({ loaded = true, webAudio = true } = {}) {
  const sounds=[]
  let time=0,nextTimer=0
  const timers=new Map(),cancelled=[]
  const context={state:'running',resume:async()=>{context.state='running'}}
  const channel=createMusicChannel({usingWebAudio:()=>webAudio,context:()=>webAudio?context:null,create(options){
    const sound={options,status:loaded?'loaded':'loading',plays:0,volumes:[],fades:[],unloads:0,
      state(){return sound.status},play(){return ++sound.plays},
      volume(value,id){sound.volumes.push({value,id});return sound},
      fade(from,to,duration,id){sound.fades.push({from,to,duration,id});return sound},
      unload(){sound.unloads++;sound.status='unloaded';return null},
      emit(event,id=1){if(event==='load')sound.status='loaded';options[`on${event}`]?.(id)},
    }
    sounds.push(sound);return sound
  }},{now:()=>time,set(callback,delay){const id=++nextTimer;timers.set(id,{at:time+delay,callback});return id},clear(id){if(timers.has(id))cancelled.push(timers.get(id).callback);timers.delete(id)}})
  return {channel,sounds,context,timers,cancelled,get sound(){return sounds.at(-1)},advance(ms){
    const until=time+ms
    while(true){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>until)break;time=next[1].at;timers.delete(next[0]);next[1].callback()}
    time=until
  }}
}

test('music preloads silently, loops independently and never restarts on repeated selection or volume changes',()=>{
  const f=fixture()
  f.channel.setMatch('game')
  expect(f.sound.options).toMatchObject({src:[basicMusicFile],loop:true,autoplay:false,volume:0,pool:1})
  expect(f.sound.plays).toBe(0)
  f.sound.emit('load');expect(f.sound.plays).toBe(0)
  f.channel.unlock();expect(f.sound.plays).toBe(1)
  f.sound.emit('play');expect(f.sound.volumes.at(-1).value).toBeCloseTo(.1)
  f.channel.configure({muted:false,volume:.25})
  expect(f.sound.volumes.at(-1).value).toBeCloseTo(.05)
  f.channel.configure({muted:false,volume:1})
  expect(f.sound.volumes.at(-1).value).toBeCloseTo(.2)
  f.channel.setMatch('game');f.channel.unlock();f.sound.emit('load')
  expect(f.sounds).toHaveLength(1);expect(f.sound.plays).toBe(1)
  f.channel.dispose();expect(f.sound.unloads).toBe(1)
})

test('pending starts use the latest gain; mute and zero master volume retire stale playback',()=>{
  for(const settings of [{muted:true,volume:.5},{muted:false,volume:0}]){
    const f=fixture()
    f.channel.setMatch('game');f.channel.unlock()
    const old=f.sound
    f.channel.configure({muted:false,volume:.4})
    expect(old.volumes).toHaveLength(0)
    f.channel.configure(settings)
    expect(old.unloads).toBe(1)
    old.emit('play');old.emit('load');old.emit('unlock')
    expect(old.volumes).toHaveLength(0)
    f.channel.configure({muted:false,volume:.4})
    expect(f.sounds).toHaveLength(2)
    f.sound.emit('play');expect(f.sound.volumes.at(-1).value).toBeCloseTo(.08)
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
    f.channel.setMatch('game');f.channel.configure({muted:false,volume:.7})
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
  f.channel.configure({muted:false,volume:NaN});f.channel.setMatch('game');f.channel.unlock()
  expect(f.sounds).toHaveLength(0)
  f.channel.configure({muted:false,volume:2});f.sound.emit('play')
  expect(f.sound.volumes.at(-1).value).toBe(.2)
  f.channel.dispose()
  const broken=createMusicChannel({create(){throw new Error('unavailable')},usingWebAudio:()=>true,context:()=>null})
  expect(()=>{broken.setMatch('game');broken.unlock();broken.dispose()}).not.toThrow()
})

test('music selection follows authoritative availability and terminal precedence, independent of owners or positions',()=>{
  const board={checkpoints:[4,2,1,3].map(order=>({id:`flag-${order}`,order,position:{x:order,y:0}}))}
  const view={id:'game',status:'RUNNING',board,players:[{id:'a',visitedCheckpoints:[]},{id:'b',visitedCheckpoints:[]}]}
  for(let track=1;track<=4;track++){
    view.players[0].visitedCheckpoints=Array.from({length:track-1},(_,i)=>`flag-${i+1}`)
    expect(selectMusic(view)).toEqual({gameId:'game',track})
  }
  view.players[1].visitedCheckpoints=view.players[0].visitedCheckpoints;view.players[0].visitedCheckpoints=[]
  expect(selectMusic(view).track).toBe(4)
  view.players[1].visitedCheckpoints.push('flag-4');expect(selectMusic(view)).toBeNull()
  for(const status of ['WAITING_FOR_PLAYERS','FINISHED'])expect(selectMusic({...view,status,placements:[{winner:true}]})).toBeNull()
  expect(selectMusic({...view,board:{checkpoints:[]}})).toBeNull()
})

test('phase replacements preserve sequential fades and never start a queued intermediate track',()=>{
  const f=fixture()
  f.channel.setMatch('game');f.channel.unlock();const first=f.sound;first.emit('play')
  f.channel.setMatch('game',2)
  expect(first.fades.at(-1)).toMatchObject({from:.1,to:0,duration:400})
  f.advance(100);f.channel.setMatch('game',3)
  expect(first.fades.at(-1).duration).toBe(300)
  f.cancelled.forEach(callback=>callback());expect(f.sounds).toHaveLength(1)
  f.advance(300)
  expect(first.unloads).toBe(1)
  const third=f.sound;expect(third.options.src).toEqual([loopMusicFiles[3]])
  third.emit('play');expect(third.fades.at(-1)).toMatchObject({from:0,to:.1,duration:400})
  f.advance(100);f.channel.setMatch('game',4)
  expect(third.fades.at(-1).from).toBeCloseTo(.025)
  expect(third.fades.at(-1).to).toBe(0)
  f.cancelled.forEach(callback=>callback());expect(f.sounds).toHaveLength(2)
  f.advance(400);expect(third.unloads).toBe(1)
  const fourth=f.sound;expect(fourth.options.src).toEqual([loopMusicFiles[4]])
  fourth.emit('play');f.advance(400)
  expect(fourth.volumes.at(-1).value).toBeCloseTo(.1)
  expect(f.sounds.filter(sound=>!sound.unloads)).toEqual([fourth])
  // Phases may share a configured file; count entries rather than infer phase from its URL.
  expect(f.sounds).toEqual([first,third,fourth])
  f.channel.dispose();expect(f.timers.size).toBe(0)
})

test('volume changes rescale fades without restarting tracks or extending their deadlines',()=>{
  const f=fixture();f.channel.setMatch('game');f.channel.unlock();f.sound.emit('play')
  f.channel.setMatch('game',2);f.advance(100)
  f.channel.configure({muted:false,volume:1})
  expect(f.sound.fades.at(-1).from).toBeCloseTo(.15)
  expect(f.sound.fades.at(-1).duration).toBe(300)
  f.advance(300);f.sound.emit('play');f.advance(100)
  f.channel.configure({muted:false,volume:.25})
  expect(f.sound.fades.at(-1).from).toBeCloseTo(.0125)
  expect(f.sound.fades.at(-1).duration).toBe(300)
  f.advance(300)
  expect(f.sound.volumes.at(-1).value).toBeCloseTo(.05)
  expect(f.sounds.map(sound=>sound.plays)).toEqual([1,1])
  f.channel.dispose()
})

test('late loading and unlock completion use the latest phase, while finish cancels both fade stages',async()=>{
  const f=fixture({loaded:false});let resume
  f.context.state='suspended';f.context.resume=()=>new Promise(resolve=>{resume=()=>{f.context.state='running';resolve()}})
  f.channel.setMatch('game');f.channel.unlock();const old=f.sound
  f.channel.setMatch('game',4);const latest=f.sound
  latest.emit('load');old.emit('load');old.emit('unlock')
  expect(old.plays).toBe(0);expect(latest.plays).toBe(0)
  resume();await Promise.resolve()
  expect(latest.plays).toBe(1)
  latest.emit('play');f.channel.setMatch(null)
  f.cancelled.forEach(callback=>callback());f.advance(1000)
  expect(latest.unloads).toBe(1);expect(f.timers.size).toBe(0)
  const g=fixture();g.channel.setMatch('game');g.channel.unlock();g.sound.emit('play');g.channel.setMatch('game',2)
  g.channel.dispose();g.cancelled.forEach(callback=>callback());g.advance(1000)
  expect(g.sounds).toHaveLength(1);expect(g.timers.size).toBe(0)
})

test('mute and zero volume cancel fades, and failures in an outgoing track do not block its replacement',()=>{
  for(const stage of ['in','out'])for(const settings of [{muted:true,volume:.5},{muted:false,volume:0}]){
    const f=fixture();f.channel.setMatch('game');f.channel.unlock();f.sound.emit('play');f.channel.setMatch('game',2)
    if(stage==='in'){f.advance(400);f.sound.emit('play')}
    f.channel.configure(settings);f.cancelled.forEach(callback=>callback());f.advance(2000)
    expect(f.timers.size).toBe(0);expect(f.sounds.every(sound=>sound.unloads>0)).toBe(true)
  }
  const f=fixture();f.channel.setMatch('game');f.channel.unlock();const old=f.sound;old.emit('play')
  f.channel.setMatch('game',2);old.emit('playerror')
  expect(f.sound.options.src).toEqual([loopMusicFiles[2]])
  const second=f.sound;second.emit('loaderror')
  f.channel.configure({muted:false,volume:.5});expect(f.sounds).toHaveLength(2)
  f.channel.unlock();expect(f.sounds).toHaveLength(3)
  expect(f.sound.options.src).toEqual([loopMusicFiles[2]])
  f.channel.dispose()
})

const running = (extra={}) => ({gameId:'game',status:'RUNNING',track:4,hasWinners:false,recoveryEpoch:0,...extra})
const finished = (extra={}) => running({status:'FINISHED',track:null,hasWinners:true,...extra})
const audible = {muted:false,volume:.5}

test('live finale replaces the loop once, ends permanently and never replays on duplicate snapshots or gestures',()=>{
  const f=fixture();f.channel.observeMatch(running());f.channel.unlock();const loop=f.sound;loop.emit('play')
  f.channel.observeMatch(finished());expect(loop.fades.at(-1).to).toBe(0)
  f.advance(400);const finale=f.sound
  expect(finale.options).toMatchObject({src:[triumphMusicFile],loop:false,autoplay:false})
  expect(loop.unloads).toBe(1);expect(finale.plays).toBe(1)
  finale.emit('play');f.advance(400);expect(finale.volumes.at(-1).value).toBeCloseTo(.5)
  f.channel.observeMatch(finished());expect(f.sounds).toHaveLength(2)
  finale.emit('end');expect(finale.unloads).toBe(1)
  f.channel.observeMatch(finished());f.channel.unlock();f.channel.configure(audible)
  expect(f.sounds).toHaveLength(2);expect(finale.plays).toBe(1)
  f.channel.dispose()
})

test('mute, zero gains and blocked autoplay consume the finish rather than defer it',()=>{
  for(const blocked of ['mute','master','gesture','context']){
    const f=fixture();f.channel.observeMatch(running())
    if(blocked!=='gesture')f.channel.unlock()
    if(blocked==='context')f.context.state='suspended'
    f.channel.configure({...audible,muted:blocked==='mute',volume:blocked==='master'?0:.5})
    f.channel.observeMatch(finished())
    f.context.state='running';f.channel.configure(audible);f.channel.unlock();f.channel.observeMatch(finished())
    expect(f.sounds.some(sound=>sound.options.src[0]===triumphMusicFile)).toBe(false)
    f.channel.dispose()
  }
})

test('historical, recovered, different-game and winnerless finishes stay silent; recovery to running permits a later live finish',()=>{
  for(const kind of ['initial','recovered','different','no-winners']){
    const f=fixture();f.channel.unlock()
    if(kind!=='initial')f.channel.observeMatch(running())
    f.channel.observeMatch(finished({recoveryEpoch:kind==='recovered'?1:0,gameId:kind==='different'?'other':'game',hasWinners:kind!=='no-winners'}))
    f.channel.unlock();f.channel.configure(audible)
    expect(f.sounds.some(sound=>sound.options.src[0]===triumphMusicFile)).toBe(false)
    f.channel.dispose()
  }
  const f=fixture();f.channel.observeMatch(running());f.channel.unlock()
  f.channel.observeMatch(running({recoveryEpoch:1}));f.sound.emit('play')
  f.channel.observeMatch(finished({recoveryEpoch:1}));f.advance(400)
  expect(f.sound.options.loop).toBe(false);f.channel.dispose()
})

test('terminal request supersedes pending loop fades and loads without releasing obsolete callbacks',()=>{
  for(const pending of ['out','in','load']){
    const f=fixture({loaded:pending!=='load'});f.channel.observeMatch(running({track:1}));f.channel.unlock()
    const first=f.sound
    if(pending!=='load')first.emit('play')
    f.channel.observeMatch(running({track:2}))
    if(pending==='in'){f.advance(400);f.sound.emit('play');f.advance(100)}
    const old=f.sound;f.channel.observeMatch(finished());f.advance(400)
    const finale=f.sound;expect(finale.options.src).toEqual([triumphMusicFile])
    old.emit('load');old.emit('play');old.emit('end');f.cancelled.forEach(callback=>callback())
    expect(f.sound).toBe(finale);expect(finale.unloads).toBe(0)
    finale.emit('load');finale.emit('play');f.advance(400)
    expect(finale.plays).toBe(1);expect(finale.volumes.at(-1).value).toBeCloseTo(.5)
    f.channel.dispose()
  }
})

test('failed or interrupted finales cannot retry, and stale callbacks cannot affect a new game',()=>{
  for(const end of ['loaderror','playerror','mute','zero','recover','dispose','replace']){
    const f=fixture({loaded:false});f.channel.observeMatch(running({track:null}));f.channel.unlock();f.channel.observeMatch(finished())
    const finale=f.sound
    if(end.endsWith('error'))finale.emit(end)
    if(end==='mute')f.channel.configure({...audible,muted:true})
    if(end==='zero')f.channel.configure({...audible,volume:0})
    if(end==='recover')f.channel.observeMatch(finished({recoveryEpoch:1}))
    if(end==='dispose')f.channel.dispose()
    if(end==='replace')f.channel.observeMatch(running({gameId:'new'}))
    finale.emit('load');finale.emit('play');finale.emit('unlock');finale.emit('end')
    f.channel.configure(audible);f.channel.unlock()
    expect(f.sounds.filter(sound=>sound.options.src[0]===triumphMusicFile)).toHaveLength(1)
    expect(finale.volumes).toHaveLength(0)
    if(end==='replace'){expect(f.sound.options.loop).toBe(true);expect(f.sound.unloads).toBe(0)}
    f.channel.dispose()
  }
})


test('finale eligibility uses authoritative winning placements for any observer and carries recovery identity',()=>{
  const view={id:'game',status:'FINISHED',board:{checkpoints:[]},players:[],placements:[{playerId:'other',winner:true},{playerId:'third',winner:true}]}
  expect(musicStateFor(view,3)).toEqual({gameId:'game',status:'FINISHED',track:null,hasWinners:true,recoveryEpoch:3})
  expect(musicStateFor({...view,placements:[{winner:false}]}).hasWinners).toBe(false)
})

test('a delayed browser resume cannot release a finale blocked at the finish boundary',async()=>{
  const f=fixture();f.context.state='suspended'
  let resume
  f.context.resume=()=>new Promise(resolve=>{resume=()=>{f.context.state='running';resolve()}})
  f.channel.observeMatch(running());f.channel.unlock();f.channel.observeMatch(finished())
  resume();await Promise.resolve();f.channel.unlock();f.channel.observeMatch(finished())
  expect(f.sounds.some(sound=>sound.options.src[0]===triumphMusicFile)).toBe(false)
  f.channel.dispose()
})


test('fixed background and ending levels ignore legacy music settings and rescale each active fade',()=>{
  const f=fixture()
  f.channel.configure({muted:false,volume:.5,musicVolume:0})
  f.channel.observeMatch(running());f.channel.unlock();const loop=f.sound;loop.emit('play')
  expect(loop.volumes.at(-1).value).toBeCloseTo(.1)
  f.channel.observeMatch(finished())
  expect(loop.fades.at(-1)).toMatchObject({from:.1,to:0,duration:400})
  f.advance(100);f.channel.configure({muted:false,volume:1})
  expect(loop.fades.at(-1).from).toBeCloseTo(.15)
  expect(loop.fades.at(-1)).toMatchObject({to:0,duration:300})
  f.advance(300);const finale=f.sound;finale.emit('play')
  expect(finale.fades.at(-1)).toMatchObject({from:0,to:1,duration:400})
  f.advance(100);f.channel.configure({muted:false,volume:.5})
  expect(finale.fades.at(-1)).toMatchObject({from:.125,to:.5,duration:300})
  f.advance(300);expect(finale.volumes.at(-1).value).toBeCloseTo(.5)
  f.channel.configure({muted:false,volume:1});expect(finale.volumes.at(-1).value).toBe(1)
  expect(finale.plays).toBe(1)
  f.channel.configure({muted:true,volume:1});expect(finale.unloads).toBe(1)
  f.channel.configure({muted:false,volume:1});f.channel.unlock()
  expect(f.sounds).toHaveLength(2)
  f.channel.dispose()
})
