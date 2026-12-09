import { createPlayerContext, expect, test } from './gameplay-test.mjs'
import { loopMusicFiles, triumphMusicFile } from '../frontend/src/presentation/musicSelection.ts'

async function observeAudio(page, html5 = false) {
  await page.addInitScript(html5 => {
    window.musicStarts=[];window.effectStarts=[];window.musicAudit=[]
    if(html5){window.AudioContext=undefined;window.webkitAudioContext=undefined;return}
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.length>1){
        (this.loop||this.buffer.duration>1?window.musicStarts:window.effectStarts).push(this)
        if(this.loop||this.buffer.duration>1)window.musicAudit.push({event:'start',duration:this.buffer.duration,time:performance.now(),active:window.musicStarts.filter(source=>!source.musicTestStopped).length})
      }
      return start.apply(this,args)
    }
    AudioBufferSourceNode.prototype.stop=function(...args){this.musicTestStopped=true;if((this.loop||this.buffer?.duration>1)&&this.buffer?.length>1)window.musicAudit.push({event:'stop',duration:this.buffer.duration,time:performance.now()});return stop.apply(this,args)}
  },html5)
  // Observe the real production Howler instance; do not replace the music channel or its audio sink.
  await page.route('**/src/presentation/music.ts*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.musicHowler = Howler;\n'})
  })
}

async function setup(page, preferences, sharedState, playerId='local', connection) {
  const gameId='10000000-0000-0000-0000-000000000077'
  if(preferences!==undefined)await page.addInitScript(value=>{
    if(!localStorage.getItem('music-preference-fixture')){
      localStorage.setItem('wreckage-audio',value);localStorage.setItem('music-preference-fixture','1')
    }
  },preferences)
  await page.addInitScript(session=>localStorage.setItem(`wreckage-session:${session.gameId}`,JSON.stringify(session)),{gameId,playerId,token:'test'})
  const state=sharedState??{id:gameId,playerId,status:'RUNNING',shieldAvailable:true,placements:[],configuration:{maxPlayers:10},
    players:[{id:playerId,name:'Alice',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0}],
    vehicles:[{id:'robot',playerId,x:1,y:1,direction:'NORTH',status:'ACTIVE'}],
    board:{width:10,height:10,walls:[],pits:[],obstacles:[],spawnPoints:[],conveyors:[],rotators:[],controlPoints:[],
      checkpoints:[1,2].map(order=>({id:`CP${order}`,order,position:{x:order+1,y:1}}))},round:null,
    continuous:{revision:1,tick:1,serverTime:new Date().toISOString(),nextTick:new Date(Date.now()+2000).toISOString(),intervalMillis:2000,
      queue:[null,null,null,null,null],lastExecutedCommand:'WAIT',activeShieldPlayerIds:[],shieldTicksRemaining:0}}
  await page.route(`**/games/${gameId}/players/${playerId}`,route=>{
    if(connection?.offline){connection.failures++;return route.abort('failed')}
    return route.fulfill({json:{...state,playerId}})
  })
  await page.route(`**/games/${gameId}/commands`,route=>{
    const slot=state.continuous.queue.findIndex((value,index)=>index>=2&&value===null)
    if(slot>=0)state.continuous.queue[slot]=route.request().postDataJSON().command
    state.continuous.revision++
    return route.fulfill({json:{...state,playerId}})
  })
  await page.goto(`/game/${gameId}`)
  await expect(page.getByTestId('game-board')).toBeVisible()
  return state
}

const musicState = page => page.evaluate(()=>{
  if(!window.musicHowler)throw new Error('The music observer was not attached to the production module')
  const sounds=window.musicHowler._howls.filter(sound=>String(sound._src).includes('/audio/music/'))
  return sounds.map(sound=>({id:sound._sounds[0]?._id,file:String(sound._src),playing:sound.playing(),loop:sound.loop(),volume:sound._sounds.length?sound.volume(sound._sounds[0]._id):0,state:sound.state()}))
})
async function expectMusic(page, volume, file) {
  await expect.poll(async()=>{
    const music=await musicState(page)
    return music.filter(sound=>sound.playing&&sound.loop&&Math.abs(sound.volume-volume)<.0001&&(!file||sound.file.endsWith(file))).length
  }).toBe(1)
}

test('one master slider scales the fixed background mix and mute preserves the saved level',async({page})=>{
  test.setTimeout(60000)
  await observeAudio(page)
  const state=await setup(page,JSON.stringify({muted:false,volume:.5,musicVolume:0}))
  const slider=page.getByRole('slider',{name:'Ljudvolym',exact:true})
  await expect(page.getByRole('slider')).toHaveCount(1)
  await expect(slider).toHaveValue('50')
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})))
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
  await slider.press('Shift');await expectMusic(page,.1)
  const starts=await page.evaluate(()=>window.musicStarts.length)
  await slider.fill('100');await expectMusic(page,.2)
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(starts)
  await slider.fill('0');await expect.poll(()=>musicState(page)).toEqual([])
  await slider.fill('50');await slider.press('Shift');await expectMusic(page,.1)
  await page.getByRole('button',{name:'Stäng av ljud'}).click()
  await expect.poll(()=>musicState(page)).toEqual([])
  await expect(slider).toHaveValue('50')
  await slider.fill('25');expect(await musicState(page)).toEqual([])
  await page.reload();await expect(slider).toHaveValue('25')
  await expect(page.getByRole('button',{name:'Slå på ljud'})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('button',{name:'Slå på ljud'}).click();await expectMusic(page,.05)
  await page.getByRole('button',{name:'Framåt',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>window.effectStarts.length)).toBe(1)
  state.status='FINISHED';state.continuous.revision++
  await expect.poll(()=>musicState(page)).toEqual([])
})

for(const [name,preferences,muted,master] of [
  ['legacy','{"muted":true,"volume":0.23}',true,'23'],
  ['saved','{"muted":false,"volume":0.7,"musicVolume":0.12}',false,'70'],
  ['saved music zero','{"muted":false,"volume":0.5,"musicVolume":0}',false,'50'],
  ['malformed','broken-json',false,'50'],
  ['invalid music','{"muted":true,"volume":0.23,"musicVolume":"bad"}',true,'23'],
  ['bounded','{"muted":false,"volume":2,"musicVolume":-1}',false,'100'],
])test(`music preferences preserve existing settings and supply safe defaults (${name})`,async({page})=>{
  await setup(page,preferences)
  await expect(page.getByRole('button',{name:muted?'Slå på ljud':'Stäng av ljud'})).toHaveAttribute('aria-pressed',String(muted))
  await expect(page.getByRole('slider',{name:'Ljudvolym',exact:true})).toHaveValue(master)
  await expect(page.getByRole('slider')).toHaveCount(1)
  await expect(page.getByRole('slider',{name:'Musikvolym',exact:true})).toHaveCount(0)
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wreckage-audio')))).toEqual({muted,volume:Number(master)/100})
})

test('blocked preference storage leaves master volume and mute usable',async({page})=>{
  await page.addInitScript(()=>{
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem
    Storage.prototype.getItem=function(key){if(key==='wreckage-audio')throw new Error('blocked');return get.call(this,key)}
    Storage.prototype.setItem=function(key,value){if(key==='wreckage-audio')throw new Error('blocked');return set.call(this,key,value)}
  })
  await observeAudio(page)
  await setup(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('40')
  await page.getByRole('button',{name:'Stäng av ljud'}).click()
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('button',{name:'Slå på ljud'}).click()
  await expectMusic(page,.08)
})

test('real HTML5 music loops and stops cleanly without Web Audio',async({page})=>{
  await observeAudio(page,true)
  const state=await setup(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click()
  await expectMusic(page,.1)
  await page.evaluate(()=>{
    const sound=window.musicHowler._howls.find(sound=>String(sound._src).includes('/audio/music/'))
    sound.seek(sound.duration()-.2,sound._sounds[0]._id)
  })
  await page.waitForTimeout(500)
  await expectMusic(page,.1)
  expect(await page.evaluate(()=>window.musicHowler._howls.find(sound=>String(sound._src).includes('/audio/music/')).seek())).toBeLessThan(2)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('0')
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('100')
  await expectMusic(page,.2)
  await page.getByRole('button',{name:'Stäng av ljud'}).click()
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('button',{name:'Slå på ljud'}).click()
  await expectMusic(page,.2)
  state.status='WAITING_FOR_PLAYERS';state.continuous.revision++
  await expect(page.getByTestId('game-lobby')).toBeVisible()
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.goto('/')
  await expect(page.getByRole('button',{name:'Bjud in till nytt spel',exact:true})).toBeVisible()
})

for(const failure of ['missing','invalid'])test(`failed music leaves real sound effects and command submission usable (${failure})`,async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  await observeAudio(page)
  let failed=false
  await page.route(`**${loopMusicFiles[1]}`,async route=>{await route.fulfill({status:failure==='missing'?404:200,contentType:'audio/mpeg',body:'unavailable'});failed=true})
  await setup(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click()
  await expect(page.getByTestId('slot-3')).toContainText('FORWARD_1')
  await expect.poll(()=>page.evaluate(()=>window.effectStarts.length)).toBe(1)
  await expect.poll(()=>failed).toBe(true)
  await expect.poll(()=>musicState(page)).toEqual([])
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
  expect(errors).toEqual([])
})

test('a delayed music load cannot play after finishing or a later gesture',async({page})=>{
  await observeAudio(page)
  let release
  const wait=new Promise(resolve=>{release=resolve})
  await page.route(`**${loopMusicFiles[1]}`,async route=>{await wait;await route.continue()})
  const pending=page.waitForRequest(`**${loopMusicFiles[1]}`)
  const state=await setup(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await pending
  state.status='FINISHED';state.continuous.revision++
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect.poll(()=>musicState(page)).toEqual([])
  release()
  await page.waitForTimeout(500)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35')
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
  await expect.poll(()=>musicState(page)).toEqual([])
})

test('music controls remain inside the heading on small and landscape screens',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await setup(page)
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:1280,height:720}]){
    await page.setViewportSize(viewport)
    const overflow=await page.locator('.game-heading').evaluate(el=>el.scrollWidth>el.clientWidth)
    expect(overflow,`Heading overflow at ${viewport.width}x${viewport.height}`).toBe(false)
    for(const name of ['Ljudvolym'])await expect(page.getByRole('slider',{name,exact:true})).toBeInViewport({ratio:1})
    if(viewport.width===320)await page.screenshot({path:'/tmp/wreckage-music-controls-320.png'})
  }
})

test('a running match without available flags stays silent after a trusted gesture',async({page})=>{
  await observeAudio(page)
  const state=await setup(page)
  state.players[0].visitedCheckpoints=['CP1','CP2'];state.players[0].capturedCheckpoints=2;state.continuous.revision++
  await expect(page.getByTestId('board-checkpoint')).toHaveCount(0)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).click()
  await expect.poll(()=>musicState(page)).toEqual([])
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
})

async function fourFlags(page, connection) {
  const state=await setup(page,undefined,undefined,'local',connection)
  state.board.checkpoints=[1,2,3,4].map(order=>({id:`CP${order}`,order,position:{x:order+1,y:1}}))
  state.players.push({id:'other',name:'Bob',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0})
  state.continuous.revision++
  await page.reload();await expect(page.getByTestId('game-board')).toBeVisible()
  return state
}
function captured(state,count) {
  state.players[0].visitedCheckpoints=Array.from({length:count},(_,i)=>`CP${i+1}`)
  state.players[0].capturedCheckpoints=count;state.continuous.revision++
}
async function assertNoOverlap(page) {
  const audit=await page.evaluate(()=>window.musicAudit)
  expect(audit.filter(event=>event.event==='start').every(event=>event.active===1)).toBe(true)
}

async function routeNextLoop(page, handler) {
  let requests=0
  let requested
  const pending=new Promise(resolve=>{requested=resolve})
  await page.route(`**${loopMusicFiles[1]}`,async route=>{
    if(++requests===1){requested();await handler(route)}else await route.continue()
  })
  return {pending}
}

test('both clients follow all four flag phases with sequential fades and unchanged ownership-transfer playback',async({browser})=>{
  test.setTimeout(90000)
  const contexts=[]
  try{
    const first=await createPlayerContext(browser);contexts.push(first)
    const alice=await first.newPage();await observeAudio(alice)
    const state=await fourFlags(alice)
    const second=await createPlayerContext(browser);contexts.push(second)
    const bob=await second.newPage();await observeAudio(bob);await setup(bob,undefined,state,'other')
    const pages=[alice,bob]
    for(const page of pages){
      await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
      await page.evaluate(()=>{window.musicSamples=[];window.musicSampleTimer=setInterval(()=>{
        for(const sound of window.musicHowler._howls.filter(sound=>String(sound._src).includes('/audio/music/'))){
          if(sound._sounds.length)window.musicSamples.push({id:sound._sounds[0]._id,file:String(sound._src),volume:sound.volume(sound._sounds[0]._id),playing:sound.playing()})
        }
      },10)})
    }
    for(const [count,file] of [[1,loopMusicFiles[2]],[2,loopMusicFiles[3]],[3,loopMusicFiles[4]]]){
      captured(state,count)
      for(const page of pages){await expect.poll(()=>page.evaluate(()=>window.musicStarts.length)).toBe(count+1);await expectMusic(page,.1,file)}
    }
    for(const page of pages){
      const samples=await page.evaluate(()=>window.musicSamples)
      // All phases currently share an asset; each separate voice must still fade.
      expect(new Set(samples.filter(sample=>sample.volume>0&&sample.volume<.09).map(sample=>sample.id)).size).toBe(4)
      expect(await page.evaluate(()=>window.musicStarts.length)).toBe(4)
      await assertNoOverlap(page)
    }
    // A new observer joins the already running fourth phase without playing earlier tracks.
    const third=await createPlayerContext(browser);contexts.push(third)
    const joining=await third.newPage();await observeAudio(joining);await setup(joining,undefined,state,'other')
    await joining.getByRole('slider',{name:'Ljudvolym',exact:true}).click()
    await expect.poll(async()=>(await musicState(joining)).filter(sound=>sound.playing&&sound.file.endsWith(loopMusicFiles[4])).length).toBe(1)
    expect(await joining.evaluate(()=>window.musicStarts.length)).toBe(1)
    state.players[0].visitedCheckpoints=['CP2','CP3'];state.players[0].capturedCheckpoints=2
    state.players[1].visitedCheckpoints=['CP1'];state.players[1].capturedCheckpoints=1
    state.continuous.tick++;state.continuous.revision++
    state.round={state:{number:state.continuous.tick,initialVehicles:state.vehicles,startEvents:[],playback:[{
      type:'FLAG_TRANSFERRED',sequence:1,checkpointId:'CP1',playerId:'local',sourcePlayerId:'other',vehicleId:'robot',sourceVehicleId:'robot-other',
      oldPosition:{x:1,y:1},newPosition:{x:1,y:1},oldDirection:'NORTH',newDirection:'NORTH',
    }]}}
    for(const page of pages){
      await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-owner-id','other')
      await expectMusic(page,.1,loopMusicFiles[4])
      expect(await page.evaluate(()=>window.musicStarts.length)).toBe(4)
    }
    state.continuous.revision++;await alice.waitForTimeout(650)
    expect(await alice.evaluate(()=>window.musicStarts.length)).toBe(4)
    state.status='FINISHED';state.continuous.revision++
    for(const page of [...pages,joining])await expect.poll(()=>musicState(page)).toEqual([])
  } finally {await Promise.all(contexts.map(context=>context.close()))}
})

test('rapid captures replace fade-out and fade-in targets without playing skipped tracks',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
    await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
  await page.clock.install();await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1000))
  async function advanceUntil(check) {
    for(let i=0;i<100&&!await check();i++)await page.clock.runFor(20)
    expect(await check()).toBe(true)
  }
  captured(state,1)
  await page.clock.runFor(500)
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-state','owned')
  captured(state,2)
  await page.getByRole('button',{name:'Höger',exact:true}).click()
  await advanceUntil(async()=>await page.evaluate(()=>window.musicStarts.length)===2&&(await musicState(page)).some(sound=>sound.playing&&sound.volume>0&&sound.volume<.08))
  captured(state,3)
  await page.getByRole('button',{name:'Vänster',exact:true}).click()
  await advanceUntil(async()=>await page.evaluate(()=>window.musicStarts.length)===3&&(await musicState(page)).some(sound=>sound.playing&&Math.abs(sound.volume-.1)<.0001))
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(3)
  await assertNoOverlap(page)
})

test('multiple captures in one snapshot select only the latest authoritative phase',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
  captured(state,2)
  await expect.poll(()=>page.evaluate(()=>window.musicStarts.length)).toBe(2)
  await expectMusic(page,.1,loopMusicFiles[3])
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(2)
  await assertNoOverlap(page)
})

for(const end of ['finish','leave'])test(`terminal state cancels a pending phase transition (${end})`,async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
  await page.clock.install();await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1000))
  captured(state,1)
  await page.clock.runFor(500)
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-state','owned')
  // Deliver the terminal snapshot as the command acknowledgment. Updating the
  // polling fixture before clicking can remove the button before the click lands.
  await page.route(`**/games/${state.id}/commands`,route=>{
    state.status=end==='finish'?'FINISHED':'WAITING_FOR_PLAYERS';state.continuous.revision++
    return route.fulfill({json:state})
  })
  await page.getByRole('button',{name:'Höger',exact:true}).click()
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.clock.runFor(1000)
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(1)
  if(end==='leave')await expect(page.getByTestId('game-lobby')).toBeVisible()
})

test('a superseded delayed load cannot interrupt the current phase',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  let release;const wait=new Promise(resolve=>{release=resolve})
  const {pending}=await routeNextLoop(page,async route=>{await wait;await route.continue()})
  try{
    await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
    captured(state,1);await pending
    captured(state,2);await page.getByRole('button',{name:'Höger',exact:true}).click()
    await expectMusic(page,.1,loopMusicFiles[3])
    release();await page.waitForTimeout(500)
    expect(await page.evaluate(()=>window.musicStarts.length)).toBe(2)
    await assertNoOverlap(page)
  } finally {release()}
})

test('failed later music is silent while commands and subsequent valid phases keep working',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  const {pending}=await routeNextLoop(page,route=>route.fulfill({status:404,body:'missing'}))
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
  captured(state,1);await pending
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-state','owned')
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('button',{name:'Höger',exact:true}).click()
  await expect(page.getByTestId('slot-4')).toContainText('TURN_RIGHT')
  captured(state,2);await expectMusic(page,.1,loopMusicFiles[3])
  await assertNoOverlap(page)
})

test('direct loading and recovery use the current phase without restarting unchanged music',async({page})=>{
  await observeAudio(page);const connection={offline:false,failures:0},state=await fourFlags(page,connection)
  captured(state,2);await page.reload();await expect(page.getByTestId('game-board')).toBeVisible()
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[3])
  connection.offline=true;await expect.poll(()=>connection.failures).toBeGreaterThan(0)
  connection.offline=false;await page.waitForTimeout(650)
  await expectMusic(page,.1,loopMusicFiles[3]);expect(await page.evaluate(()=>window.musicStarts.length)).toBe(1)
  connection.offline=true;const failures=connection.failures
  await expect.poll(()=>connection.failures).toBeGreaterThan(failures)
  captured(state,3);connection.offline=false
  await expect.poll(()=>page.evaluate(()=>window.musicStarts.length)).toBe(2)
  await expectMusic(page,.1,loopMusicFiles[4])
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(2)
  await assertNoOverlap(page)
})

test('a delayed real browser unlock starts only the latest authoritative phase',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.evaluate(async()=>{
    const context=window.musicHowler.ctx
    await context.suspend()
    const resume=context.resume.bind(context),pending=[]
    context.resume=()=>new Promise(resolve=>pending.push(resolve))
    window.releaseMusicContext=async()=>{await resume();context.resume=resume;pending.forEach(resolve=>resolve())}
  })
  await page.getByRole('button',{name:'Framåt',exact:true}).click()
  captured(state,2)
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP2"]')).toHaveAttribute('data-state','owned')
  await expect.poll(async()=>(await musicState(page)).some(sound=>sound.file.endsWith(loopMusicFiles[3])&&sound.state==='loaded')).toBe(true)
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
  await page.evaluate(()=>window.releaseMusicContext())
  await expectMusic(page,.1,loopMusicFiles[3])
  expect(await page.evaluate(()=>window.musicStarts.length)).toBe(1)
  await assertNoOverlap(page)
})

test('HTML5 phase transitions remain sequential and respect controls during fades',async({page})=>{
  await observeAudio(page,true);const state=await fourFlags(page)
  await page.getByRole('button',{name:'Framåt',exact:true}).click();await expectMusic(page,.1,loopMusicFiles[1])
  await page.evaluate(()=>{window.htmlMusicCounts=[];setInterval(()=>window.htmlMusicCounts.push(window.musicHowler._howls.filter(sound=>String(sound._src).includes('/audio/music/')&&sound.playing()&&sound._sounds[0]?._node.volume>0).length),10)})
  const previousId=(await musicState(page))[0].id
  captured(state,1)
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-state','owned')
  await expect.poll(async()=>(await musicState(page))[0]?.id).not.toBe(previousId)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('100')
  await expectMusic(page,.2,loopMusicFiles[2])
  const phase2Id=(await musicState(page))[0].id
  captured(state,3);await expect.poll(async()=>(await musicState(page))[0]?.id).not.toBe(phase2Id);await expectMusic(page,.2,loopMusicFiles[4])
  expect(await page.evaluate(()=>Math.max(...window.htmlMusicCounts))).toBeLessThanOrEqual(1)
  state.status='FINISHED';state.continuous.revision++;await expect.poll(()=>musicState(page)).toEqual([])
})

async function expectTriumph(page,volume=.5) {
  await expect.poll(()=>musicState(page),{timeout:15000}).toEqual([expect.objectContaining({
    file:expect.stringContaining(triumphMusicFile),playing:true,loop:false,volume:expect.closeTo(volume,4),
  })])
}
function finish(state,shared=false) {
  state.status='FINISHED';state.placements=[{playerId:'local',placement:1,winner:true},
    {playerId:'other',placement:shared?1:2,winner:shared}];state.continuous.revision++
}

test('ending music uses full master gain and changes level without replaying',async({page})=>{
  test.setTimeout(60000)
  await observeAudio(page)
  const state=await setup(page,JSON.stringify({muted:false,volume:1,musicVolume:0}))
  const slider=page.getByRole('slider',{name:'Ljudvolym',exact:true})
  await slider.press('Shift');await expectMusic(page,.2)
  finish(state);await expectTriumph(page,1)
  const starts=await page.evaluate(()=>window.musicStarts.filter(source=>!source.loop).length)
  await slider.fill('50');await expectTriumph(page,.5)
  expect(await page.evaluate(()=>window.musicStarts.filter(source=>!source.loop).length)).toBe(starts)
  await slider.fill('0');await expect.poll(()=>musicState(page)).toEqual([])
  await slider.fill('100');await slider.press('Shift');await page.waitForTimeout(600)
  expect(await musicState(page)).toEqual([])
  expect(await page.evaluate(()=>window.musicStarts.filter(source=>!source.loop).length)).toBe(starts)
})

for(const shared of [false,true])test(`live triumph plays once for winner and other observer; all observers receive victory instead of completion (shared=${shared})`,async({browser})=>{
  test.setTimeout(90000)
  const contexts=[]
  try{
    const first=await createPlayerContext(browser);contexts.push(first)
    const alice=await first.newPage();await observeAudio(alice);const state=await fourFlags(alice)
    const second=await createPlayerContext(browser);contexts.push(second)
    const bob=await second.newPage();await observeAudio(bob);await setup(bob,undefined,state,'other')
    for(const page of [alice,bob]){
      await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
    }
    finish(state,shared)
    for(const page of [alice,bob]){
      await expectTriumph(page);await assertNoOverlap(page)
      // Every observer now receives the existing 650 ms victory effect, never the 400 ms completion effect.
      await expect.poll(()=>finishEffects(page)).toEqual([650])
    }
    // Seek the configured, unmodified asset near its end to exercise actual end cleanup.
    const startsAtEnd=new Map()
    for(const page of [alice,bob]){
      await page.evaluate(file=>{const sound=window.musicHowler._howls.find(sound=>String(sound._src).endsWith(file));sound.seek(sound.duration()-.2,sound._sounds[0]._id)},triumphMusicFile)
      await expect.poll(()=>musicState(page)).toEqual([])
      startsAtEnd.set(page,await page.evaluate(()=>window.musicStarts.filter(source=>!source.loop).length))
    }
    await expect.poll(()=>musicState(alice)).toEqual([])
    await expect.poll(()=>musicState(bob)).toEqual([])
    state.continuous.revision++
    for(const page of [alice,bob]){
      await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35')
      await page.getByRole('button',{name:'Stäng av ljud'}).click();await page.getByRole('button',{name:'Slå på ljud'}).click()
      await page.waitForTimeout(600)
      expect(await page.evaluate(()=>window.musicStarts.filter(source=>!source.loop).length)).toBe(startsAtEnd.get(page))
      expect(await finishEffects(page)).toEqual([650])
      expect(await musicState(page)).toEqual([])
      await page.reload();await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift')
      await page.waitForTimeout(600);expect(await musicState(page)).toEqual([])
      expect(await page.evaluate(()=>window.musicStarts.length)).toBe(0)
      expect(await finishEffects(page)).toEqual([])
    }
  } finally {await Promise.all(contexts.map(context=>context.close()))}
})

for(const blocked of ['mute','master','gesture'])test(`blocked live triumph stays skipped after settings and gestures (${blocked})`,async({page})=>{
  await observeAudio(page)
  const preferences={muted:blocked==='mute',volume:blocked==='master'?0:.5}
  const state=await setup(page,JSON.stringify(preferences))
  if(blocked!=='gesture')await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift')
  finish(state)
  await expect(page.locator('.game-page')).toHaveCount(1)
  // Wait for the authoritative finish to be consumed before restoring audibility.
  await expect(page.locator('h1 span').filter({hasText:'Slut'})).toBeVisible()
  if(blocked==='mute')await page.getByRole('button',{name:'Slå på ljud'}).click()
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('50')
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35')
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift')
  await page.waitForTimeout(800)
  expect(await musicState(page)).toEqual([])
  expect(await page.evaluate(()=>window.musicStarts.some(source=>!source.loop))).toBe(false)
  expect(await finishEffects(page)).toEqual([])
})

test('a finish learned through recovery stays silent after reconnect and later gestures',async({page})=>{
  await observeAudio(page);const connection={offline:false,failures:0},state=await fourFlags(page,connection)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  connection.offline=true;await expect.poll(()=>connection.failures).toBeGreaterThan(0)
  finish(state);connection.offline=false
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35');await page.waitForTimeout(700)
  expect(await page.evaluate(()=>window.musicStarts.some(source=>!source.loop))).toBe(false)
  expect(await finishEffects(page)).toEqual([])
})

for(const end of ['mute','leave','failure'])test(`pending triumph cannot start after cancellation or retry after failure (${end})`,async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  let release;const wait=new Promise(resolve=>{release=resolve})
  await page.route(`**${triumphMusicFile}`,async route=>{await wait;if(end==='failure')await route.fulfill({status:404,body:'missing'});else await route.continue()})
  try{
    await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
    const pending=page.waitForRequest(`**${triumphMusicFile}`);finish(state);await pending
    if(end==='mute')await page.getByRole('button',{name:'Stäng av ljud'}).click()
    if(end==='leave')await page.goto('/')
    release();await page.waitForTimeout(700)
    if(end!=='leave'){
      if(end==='mute')await page.getByRole('button',{name:'Slå på ljud'}).click()
      await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35');await page.waitForTimeout(500)
      expect(await musicState(page)).toEqual([])
    }
    expect(await page.evaluate(()=>window.musicStarts.some(source=>!source.loop))).toBe(false)
  } finally {release()}
})

test('live finish replaces a pending phase load and leaving an audible finale cleans up',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  let release;const wait=new Promise(resolve=>{release=resolve})
  const {pending}=await routeNextLoop(page,async route=>{await wait;await route.continue()})
  try{
    await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
    captured(state,1);await pending
    finish(state);await expectTriumph(page)
    release();await page.waitForTimeout(600)
    expect(await page.evaluate(()=>window.musicStarts.map(source=>source.loop))).toEqual([true,false])
    await assertNoOverlap(page)
    state.status='WAITING_FOR_PLAYERS';state.continuous.revision++
    await expect(page.getByTestId('game-lobby')).toBeVisible();await expect.poll(()=>musicState(page)).toEqual([])
  } finally {release()}
})

test('real HTML5 triumph is non-looping and cannot restart after its end',async({page})=>{
  await observeAudio(page,true);const state=await fourFlags(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  finish(state);await expectTriumph(page)
  await page.evaluate(file=>{const sound=window.musicHowler._howls.find(sound=>String(sound._src).endsWith(file));sound.seek(sound.duration()-.2,sound._sounds[0]._id)},triumphMusicFile)
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).fill('35');await page.waitForTimeout(500)
  expect(await musicState(page)).toEqual([])
})

test('browser autoplay suspension at the live finish consumes triumph before a delayed resume',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  await page.evaluate(async()=>{
    const context=window.musicHowler.ctx,resume=context.resume.bind(context)
    await context.suspend();context.resume=()=>new Promise(()=>{})
    window.restoreMusicContext=async()=>{context.resume=resume;await resume()}
  })
  finish(state)
  await expect.poll(()=>musicState(page)).toEqual([])
  await page.evaluate(()=>window.restoreMusicContext())
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await page.waitForTimeout(700)
  expect(await musicState(page)).toEqual([])
  expect(await page.evaluate(()=>window.musicStarts.some(source=>!source.loop))).toBe(false)
  expect(await finishEffects(page)).toEqual([])
})


const finishEffects = page => page.evaluate(()=>window.effectStarts.map(source=>Math.round(source.buffer.duration*1000)).filter(duration=>duration===650||duration===400))

function finishWithPlayback(state) {
  const initialVehicles=structuredClone(state.vehicles)
  state.continuous.tick++
  state.round={state:{number:state.continuous.tick,initialVehicles,startEvents:[],playback:[{
    type:'MOVE',sequence:1,playerId:'local',vehicleId:'robot',oldPosition:{x:1,y:1},newPosition:{x:2,y:1},oldDirection:'NORTH',newDirection:'NORTH',
  }]}}
  state.vehicles[0].x=2
  finish(state)
}

test('shared victory waits for final visual playback while triumph keeps its original timing',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  // Capture the DOM state at each real native audio start, without replacing either audio channel.
  await page.evaluate(()=>{
    window.finishAudioFrames=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.duration>1||Math.abs((this.buffer?.duration??0)-.65)<.001){
        window.finishAudioFrames.push({duration:this.buffer.duration,heading:document.querySelector('h1 span')?.textContent})
      }
      return start.apply(this,args)
    }
  })
  const requested=page.waitForRequest(`**${triumphMusicFile}`)
  finishWithPlayback(state)
  await requested
  await expect(page.locator('h1 span')).toHaveText('Avslutar')
  expect(await finishEffects(page)).toEqual([])
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect.poll(()=>finishEffects(page)).toEqual([650])
  await expectTriumph(page)
  const frames=await page.evaluate(()=>window.finishAudioFrames)
  expect(frames.find(frame=>Math.abs(frame.duration-.65)<.001).heading).toBe('Slut')
  expect(frames.filter(frame=>frame.duration>1)).toHaveLength(1)
  state.continuous.revision++;await page.waitForTimeout(700)
  expect(await finishEffects(page)).toEqual([650])
})

test('winnerless live finish retains exactly one ordinary completion effect and no triumph',async({page})=>{
  await observeAudio(page);const state=await fourFlags(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  state.status='FINISHED';state.continuous.revision++
  await expect.poll(()=>finishEffects(page)).toEqual([400])
  expect(await musicState(page)).toEqual([])
  state.continuous.revision++;await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await page.waitForTimeout(600)
  expect(await finishEffects(page)).toEqual([400])
})

for(const end of ['recover','leave'])test(`pending settled victory is discarded on ${end}`,async({page})=>{
  await observeAudio(page);const connection={offline:false,failures:0},state=await fourFlags(page,connection)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  await page.clock.install();await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1000))
  finishWithPlayback(state)
  await page.clock.runFor(500)
  await expect(page.locator('h1 span')).toHaveText('Avslutar')
  if(end==='recover'){
    connection.offline=true;await page.clock.runFor(500);await expect.poll(()=>connection.failures).toBeGreaterThan(0)
    connection.offline=false;await page.clock.runFor(500)
    await expect(page.locator('h1 span')).toHaveText('Slut')
  } else {
    state.status='WAITING_FOR_PLAYERS';state.continuous.revision++;await page.clock.runFor(500)
    await expect(page.getByTestId('game-lobby')).toBeVisible()
  }
  await page.clock.runFor(1600)
  expect(await finishEffects(page)).toEqual([])
})

async function celebrationGame(page,connection) {
  const state=await fourFlags(page,connection)
  state.players.push({id:'loser',name:'Charlie',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0})
  state.vehicles.push({id:'robot-other',playerId:'other',x:5,y:3,direction:'EAST',status:'ACTIVE'},
    {id:'robot-loser',playerId:'loser',x:8,y:6,direction:'SOUTH',status:'ACTIVE'})
  state.continuous.revision++
  await page.reload();await expect(page.getByTestId('player-vehicle')).toHaveCount(3)
  return state
}
const winningRobots = page => page.locator('[data-testid="player-vehicle"][data-winning="true"]')
async function pulseSamples(page,duration=2200) {
  return page.evaluate(duration=>new Promise(resolve=>{
    const frames=[],started=performance.now()
    function sample(){
      const robots=[...document.querySelectorAll('[data-testid="player-vehicle"]')]
      frames.push(robots.map(robot=>{
        const visual=robot.querySelector('.vehicle-celebration'),cell=robot.getBoundingClientRect(),box=visual.getBoundingClientRect()
        const matrix=new DOMMatrixReadOnly(getComputedStyle(visual).transform)
        return {player:robot.dataset.playerId,scale:Math.hypot(matrix.a,matrix.b),angle:Math.atan2(matrix.b,matrix.a)*180/Math.PI,
          dx:(box.x+box.width/2)-(cell.x+cell.width/2),dy:(box.y+box.height/2)-(cell.y+cell.height/2)}
      }))
      if(performance.now()-started<duration)requestAnimationFrame(sample);else resolve(frames)
    }
    requestAnimationFrame(sample)
  }),duration)
}

test('historical shared winners rock both ways while pulsing without moving cells or labels',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'})
  const state=await celebrationGame(page)
  state.continuous.activeShieldPlayerIds=['local','other']
  finish(state,true);await page.reload()
  await expect(winningRobots(page)).toHaveCount(2)
  const decorations=page.locator('[data-winning="true"] small')
  const positions=await decorations.evaluateAll(elements=>elements.map(el=>{
    const box=el.getBoundingClientRect();return {x:box.x,y:box.y,width:box.width,height:box.height}
  }))
  expect(positions).toHaveLength(2)
  const frames=await pulseSamples(page)
  for(const player of ['local','other']){
    const samples=frames.map(frame=>frame.find(robot=>robot.player===player))
    const angles=samples.map(robot=>robot.angle),scales=samples.map(robot=>robot.scale)
    expect(Math.min(...angles)).toBeLessThan(-5)
    expect(Math.max(...angles)).toBeGreaterThan(5)
    expect(Math.max(...angles.map(Math.abs))).toBeLessThan(30)
    expect(Math.min(...scales)).toBeCloseTo(1.15,2)
    expect(Math.max(...scales)).toBeCloseTo(1.25,2)
    // See both halves of the dance more than once, rather than a single turn.
    const sides=angles.filter(angle=>Math.abs(angle)>5).map(angle=>Math.sign(angle))
    expect(sides.filter((side,index)=>index>0&&side!==sides[index-1]).length).toBeGreaterThanOrEqual(3)
  }
  for(const frame of frames){
    expect(frame[0].angle).toBeCloseTo(frame[1].angle,3)
    for(const robot of frame){
      expect(Math.abs(robot.dx)).toBeLessThan(.1);expect(Math.abs(robot.dy)).toBeLessThan(.1)
      if(robot.player==='loser'){expect(robot.angle).toBe(0);expect(robot.scale).toBe(1)}
    }
  }
  await expect(page.locator('[data-player-id="local"][data-testid="player-vehicle"]')).toHaveAttribute('data-direction','NORTH')
  await expect(page.locator('[data-player-id="other"][data-testid="player-vehicle"]')).toHaveAttribute('data-direction','EAST')
  await expect(page.locator('[data-player-id="other"] .vehicle-direction')).toHaveAttribute('data-rotation','90')
  expect(await decorations.evaluateAll(elements=>elements.map(el=>{
    const box=el.getBoundingClientRect();return {x:box.x,y:box.y,width:box.width,height:box.height}
  }))).toEqual(positions)
})

// These checks exercise the existing live board, production animation CSS and real audio.
test('winning robots wait for final playback then pulse continuously without changing cells or losing robots',async({page})=>{
  await observeAudio(page);const state=await celebrationGame(page)
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
  const winner=page.locator('[data-player-id="local"][data-testid="player-vehicle"]')
  const before=await winner.boundingBox()
  const losing=page.locator('[data-player-id="loser"][data-testid="player-vehicle"]')
  const losingBefore=await losing.boundingBox()
  finishWithPlayback(state)
  await expect(page.locator('h1 span')).toHaveText('Avslutar')
  await expect(winningRobots(page)).toHaveCount(0)
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect(winningRobots(page)).toHaveCount(1)
  await expect(winner).toHaveAttribute('data-x','2')
  await expect.poll(()=>finishEffects(page)).toEqual([650])
  const frames=await pulseSamples(page)
  const scales=frames.map(frame=>frame.find(robot=>robot.player==='local').scale)
  expect(Math.min(...scales)).toBeCloseTo(1.15,2);expect(Math.max(...scales)).toBeCloseTo(1.25,2)
  for(const frame of frames)for(const robot of frame){
    expect(Math.abs(robot.dx)).toBeLessThan(.1);expect(Math.abs(robot.dy)).toBeLessThan(.1)
    if(robot.player!=='local')expect(robot.scale).toBe(1)
  }
  const after=await winner.boundingBox()
  expect(after.width).toBeCloseTo(before.width,2);expect(after.height).toBeCloseTo(before.height,2)
  expect(await losing.boundingBox()).toEqual(losingBefore)
  await expect(winner.locator('.vehicle-direction')).toHaveAttribute('data-rotation','0')
  expect(await finishEffects(page)).toEqual([650])
})

test('shared winning robots pulse together across snapshots and fit existing portrait and landscape presentation',async({page})=>{
  await observeAudio(page);const state=await celebrationGame(page)
  finish(state,true)
  await expect(winningRobots(page)).toHaveCount(2)
  const frames=await pulseSamples(page,1200)
  for(const frame of frames){
    expect(frame.find(robot=>robot.player==='local').scale).toBeCloseTo(frame.find(robot=>robot.player==='other').scale,3)
    expect(frame.find(robot=>robot.player==='local').angle).toBeCloseTo(frame.find(robot=>robot.player==='other').angle,3)
    expect(frame.find(robot=>robot.player==='loser').scale).toBe(1)
    expect(frame.find(robot=>robot.player==='loser').angle).toBe(0)
  }
  await expect(page.locator('[data-player-id="other"] .vehicle-direction')).toHaveAttribute('data-rotation','90')
  await page.evaluate(()=>window.originalWinnerAnimation=document.querySelector('[data-winning="true"] .vehicle-celebration').getAnimations()[0])
  state.continuous.revision++;await page.waitForTimeout(700)
  expect(await page.evaluate(()=>document.querySelector('[data-winning="true"] .vehicle-celebration').getAnimations()[0]===window.originalWinnerAnimation)).toBe(true)
  for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:568,height:320}]){
    await page.setViewportSize(viewport)
    await expect(page.getByTestId('game-board')).toBeInViewport({ratio:1})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`/tmp/wreckage-celebration-${viewport.width}x${viewport.height}.png`})
  }
})

for(const mode of ['reload','recovery'])test(`historical winning robot highlighting appears immediately without audio (${mode})`,async({page})=>{
  await observeAudio(page);const connection={offline:false,failures:0},state=await celebrationGame(page,connection)
  if(mode==='recovery'){
    await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await expectMusic(page,.1)
    connection.offline=true;await expect.poll(()=>connection.failures).toBeGreaterThan(0)
  }
  finishWithPlayback(state)
  if(mode==='reload')await page.reload();else connection.offline=false
  await expect(winningRobots(page)).toHaveCount(1)
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect(page.locator('.tick-board')).toHaveClass(/timeline-snap/)
  const frames=await pulseSamples(page,1100)
  expect(Math.min(...frames.map(frame=>frame[0].angle))).toBeLessThan(-5)
  expect(Math.max(...frames.map(frame=>frame[0].angle))).toBeGreaterThan(5)
  expect(await finishEffects(page)).toEqual([])
  await page.getByRole('slider',{name:'Ljudvolym',exact:true}).press('Shift');await page.waitForTimeout(600)
  expect(await finishEffects(page)).toEqual([])
})

test('reduced motion shows static 120 percent winners and reacts to preference changes without replaying audio',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await observeAudio(page);const state=await celebrationGame(page)
  finish(state,true);await page.reload()
  await expect(winningRobots(page)).toHaveCount(2)
  const staticFrames=await pulseSamples(page,600)
  for(const frame of staticFrames)for(const robot of frame){
    expect(robot.scale).toBeCloseTo(robot.player==='loser'?1:1.2,4);expect(robot.angle).toBe(0)
  }
  expect(await winningRobots(page).first().locator('.vehicle-celebration').evaluate(el=>el.getAnimations().length)).toBe(0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  const moving=await pulseSamples(page,1100)
  expect(Math.max(...moving.map(frame=>frame[0].scale))-Math.min(...moving.map(frame=>frame[0].scale))).toBeGreaterThan(.09)
  expect(Math.min(...moving.map(frame=>frame[0].angle))).toBeLessThan(-5)
  expect(Math.max(...moving.map(frame=>frame[0].angle))).toBeGreaterThan(5)
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const frame of await pulseSamples(page,400)){
    expect(frame[0].scale).toBeCloseTo(1.2,4);expect(frame[0].angle).toBe(0)
  }
  expect(await finishEffects(page)).toEqual([])
})

for(const mode of ['winnerless','absent'])test(`only currently rendered authoritative winners can be enlarged (${mode})`,async({page})=>{
  await observeAudio(page);const state=await celebrationGame(page)
  // Winning placements alone must not celebrate a still-running match.
  state.placements=[{playerId:'local',placement:1,winner:true}];state.continuous.revision++
  await page.waitForTimeout(650);await expect(winningRobots(page)).toHaveCount(0)
  if(mode==='absent')state.vehicles=state.vehicles.filter(vehicle=>vehicle.playerId!=='local')
  else state.placements=[]
  state.status='FINISHED';state.continuous.revision++
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect(winningRobots(page)).toHaveCount(0)
  await expect(page.getByTestId('player-vehicle')).toHaveCount(mode==='absent'?2:3)
  for(const frame of await pulseSamples(page,300))for(const robot of frame){expect(robot.scale).toBe(1);expect(robot.angle).toBe(0)}
})

for(const end of ['leave','change-match'])test(`winner animation is retired on ${end}`,async({page})=>{
  await observeAudio(page);const state=await celebrationGame(page)
  finish(state);await expect(winningRobots(page)).toHaveCount(1)
  await page.evaluate(()=>{
    window.retiredWinner=document.querySelector('[data-winning="true"] .vehicle-celebration')
    window.retiredWinnerAnimation=window.retiredWinner.getAnimations()[0]
  })
  if(end==='leave'){
    state.status='WAITING_FOR_PLAYERS';state.continuous.revision++
    await expect(page.getByTestId('game-lobby')).toBeVisible()
  } else {
    // Deterministic identity replacement exercises reuse of the same robot IDs in another match.
    state.id='10000000-0000-0000-0000-000000000078';state.status='RUNNING';state.placements=[];state.continuous.revision=1
    await expect(page.locator('h1 span')).toHaveText('Spelar')
    await expect(page.getByTestId('player-vehicle')).toHaveCount(3)
  }
  await expect(winningRobots(page)).toHaveCount(0)
  await expect.poll(()=>page.evaluate(()=>({connected:window.retiredWinner.isConnected,state:window.retiredWinnerAnimation.playState}))).toEqual({connected:false,state:'idle'})
})
