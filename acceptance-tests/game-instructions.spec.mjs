import { expect, test } from '@playwright/test'

async function openGame(page,{status='RUNNING',gameId='10000000-0000-0000-0000-000000000099',joined=true}={}) {
  const playerId='local'
  const state={id:gameId,playerId,status,hostPlayerId:playerId,configuration:{maxPlayers:10},shieldAvailable:true,
    players:[{id:playerId,name:'Alice',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0},{id:'other',name:'Bob',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0}],
    vehicles:[{id:'robot',playerId,x:1,y:1,direction:'NORTH',status:'ACTIVE'}],placements:[],round:null,
    board:{width:10,height:10,walls:[],pits:[],obstacles:[],spawnPoints:[],conveyors:[],rotators:[],controlPoints:[],checkpoints:[{id:'CP1',order:1,position:{x:2,y:1}}]},
    continuous:{revision:1,tick:1,serverTime:new Date().toISOString(),nextTick:new Date(Date.now()+2000).toISOString(),intervalMillis:2000,
      queue:[null,null,null,null,null],lastExecutedCommand:'WAIT',activeShieldPlayerIds:[],shieldTicksRemaining:0}}
  await page.addInitScript(({session,joined})=>{
    if(joined)localStorage.setItem(`wreckage-session:${session.gameId}`,JSON.stringify(session))
    localStorage.setItem(`wreckage-host:${session.gameId}`,'host-token')
  },{session:{gameId,playerId,token:'test'},joined})
  await page.route(`**/games/${gameId}`,route=>route.fulfill({json:state}))
  await page.route(`**/games/${gameId}/players`,route=>route.fulfill({json:{...state.players[0],token:'test'}}))
  await page.route(`**/games/${gameId}/players/${playerId}`,route=>route.fulfill({json:state}))
  await page.goto(`/game/${gameId}`)
  return state
}

test('start page always shows the short Swedish guide, even when automatic help is disabled',async({page})=>{
  await page.goto('/')
  const guide=page.getByRole('region',{name:'Så spelar du'})
  await expect(guide).toBeVisible()
  await expect(guide.getByRole('listitem')).toHaveCount(6)
  await expect(guide).toContainText('Inlagda kommandon kan inte ändras.')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(()=>localStorage.setItem('wreckage-instructions-hidden','true'))
  await page.reload()
  await expect(guide).toBeVisible()
})

test('joined lobby opens help once and dismissal survives the match starting and ordinary updates',async({page})=>{
  const state=await openGame(page,{status:'WAITING_FOR_PLAYERS'})
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button',{name:'Stäng'})).toBeFocused()
  await dialog.getByRole('button',{name:'Stäng'}).click()
  const help=page.getByRole('button',{name:'Visa spelinstruktioner'})
  await expect(help).toBeFocused()
  state.status='RUNNING';state.continuous.revision++
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(dialog).not.toBeVisible()
  await help.click();await expect(dialog).toBeVisible()
  state.continuous.tick=2;state.continuous.revision++
  await expect(page.locator('.tick-status')).toContainText('Tick 2')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(help).toBeFocused()
})

test('help remains open and focused if another player starts the match',async({page})=>{
  const state=await openGame(page,{status:'WAITING_FOR_PLAYERS'})
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await expect(dialog).toBeVisible()
  state.status='RUNNING';state.continuous.revision++
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button',{name:'Stäng'})).toBeFocused()
})

test('never again survives reload and another match, while manual help can re-enable automatic opening',async({page})=>{
  await openGame(page)
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await expect(dialog).toBeVisible()
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).check()
  await dialog.getByRole('button',{name:'Stäng'}).click()
  await page.reload();await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(dialog).not.toBeVisible()
  await openGame(page,{gameId:'10000000-0000-0000-0000-000000000098'})
  await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await expect(dialog.getByRole('checkbox',{name:'Visa aldrig igen'})).toBeChecked()
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).uncheck()
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(dialog).toBeVisible()
})

test('manual help reflects a cleared saved preference',async({page})=>{
  await openGame(page)
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).check()
  await page.keyboard.press('Escape')
  await page.evaluate(()=>localStorage.removeItem('wreckage-instructions-hidden'))
  await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await expect(dialog.getByRole('checkbox',{name:'Visa aldrig igen'})).not.toBeChecked()
})

test('invitation waits until joining before opening help',async({page})=>{
  await openGame(page,{status:'WAITING_FOR_PLAYERS',joined:false})
  await expect(page.getByRole('textbox',{name:'Spelarnamn'})).toBeVisible()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(page.getByRole('button',{name:'Visa spelinstruktioner'})).toHaveCount(0)
  await page.getByRole('textbox',{name:'Spelarnamn'}).fill('Alice')
  await page.getByRole('button',{name:'Gå med',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Så spelar du'})).toBeVisible()
})

test('ordinary reload offers help again, but historical finished games only offer manual help',async({page})=>{
  const state=await openGame(page)
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload();await expect(dialog).toBeVisible()
  state.status='FINISHED';state.continuous.revision++
  await expect(page.locator('.tick-status')).toContainText('Slut')
  await expect(dialog).toBeVisible()
  await page.reload();await expect(page.getByTestId('game-board')).toBeVisible()
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await expect(dialog).toBeVisible()
})

test('blocked preference storage keeps dismissal, manual help and the session checkbox usable',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    const get=Storage.prototype.getItem,set=Storage.prototype.setItem
    Storage.prototype.getItem=function(key){if(key==='wreckage-instructions-hidden')throw new Error('blocked');return get.call(this,key)}
    Storage.prototype.setItem=function(key,value){if(key==='wreckage-instructions-hidden')throw new Error('blocked');return set.call(this,key,value)}
  })
  await openGame(page)
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).check()
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await expect(dialog.getByRole('checkbox',{name:'Visa aldrig igen'})).toBeChecked()
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).uncheck()
  await dialog.getByRole('button',{name:'Stäng'}).click()
  await expect(dialog).not.toBeVisible()
  expect(errors).toEqual([])
})

for(const saved of ['false','invalid'])test(`enabled or malformed preference still offers help (${saved})`,async({page})=>{
  await page.addInitScript(value=>localStorage.setItem('wreckage-instructions-hidden',value),saved)
  await openGame(page)
  await expect(page.getByRole('dialog',{name:'Så spelar du'})).toBeVisible()
  await expect(page.getByRole('checkbox',{name:'Visa aldrig igen'})).not.toBeChecked()
})

for(const saved of [false,true])test(`failed writes preserve the session choice when reads still work (${saved})`,async({page})=>{
  await page.addInitScript(saved=>{
    localStorage.setItem('wreckage-instructions-hidden',String(saved))
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){
      if(key==='wreckage-instructions-hidden')throw new DOMException('Storage full','QuotaExceededError')
      return set.call(this,key,value)
    }
  },saved)
  await openGame(page)
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  if(saved)await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await dialog.getByRole('checkbox',{name:'Visa aldrig igen'}).setChecked(!saved)
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Visa spelinstruktioner'}).click()
  await expect(dialog.getByRole('checkbox',{name:'Visa aldrig igen'})).toBeChecked({checked:!saved})
  expect(await page.evaluate(()=>localStorage.getItem('wreckage-instructions-hidden'))).toBe(String(saved))
})

test('modal keeps focus, blocks game input and keeps close visible on small screens',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  const state=await openGame(page)
  let commands=0
  await page.route(`**/games/${state.id}/commands`,route=>{commands++;return route.fulfill({json:state})})
  const dialog=page.getByRole('dialog',{name:'Så spelar du'})
  await expect(dialog).toBeVisible()
  for(let i=0;i<5;i++){
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true)
  }
  const forward=page.getByRole('button',{name:'Framåt',exact:true})
  const box=await forward.boundingBox()
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
  expect(commands).toBe(0)
  for(const viewport of [{width:320,height:568},{width:568,height:320},{width:390,height:844},{width:1280,height:720}]){
    await page.setViewportSize(viewport)
    await expect(dialog.getByRole('button',{name:'Stäng'})).toBeInViewport({ratio:1})
    await expect(dialog.getByRole('checkbox')).toBeInViewport({ratio:1})
    const rect=await dialog.boundingBox()
    expect(rect.width).toBeLessThanOrEqual(viewport.width)
    expect(rect.height).toBeLessThanOrEqual(viewport.height)
    if(viewport.width===320)await page.screenshot({path:'/tmp/wreckage-instructions-320.png'})
  }
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:320,height:568})
  await expect(page.getByRole('button',{name:'Visa spelinstruktioner'})).toBeInViewport({ratio:1})
  expect(await page.locator('.game-heading').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
  await forward.click();await expect.poll(()=>commands).toBe(1)
})
