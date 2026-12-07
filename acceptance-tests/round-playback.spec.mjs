import { createPlayerContext, expect, test } from './gameplay-test.mjs'
import { playerSnapshot, openSnapshot, event, publishTick, freeze, consumeTick } from './snapshot-fixture.mjs'

const robot=page=>page.getByTestId('player-vehicle').filter({hasText:'Per'})

test('two observers present the same ordered authoritative movement and turn',async({browser})=>{
  const contexts=[]
  try {
    const state=playerSnapshot(),pages=[]
    for(let i=0;i<2;i++){
      const context=await createPlayerContext(browser);contexts.push(context)
      const page=await context.newPage();pages.push(page);await openSnapshot(page,state)
      await page.evaluate(()=>{
        window.robotFrames=[]
        const record=()=>{
          const robot=document.querySelector('[data-testid="player-vehicle"]')
          window.robotFrames.push(`${robot.dataset.x}:${robot.dataset.direction}`)
        }
        new MutationObserver(record).observe(document.querySelector('[data-testid="game-board"]'),{subtree:true,attributes:true,attributeFilter:['data-x','data-direction']})
      })
    }
    publishTick(state,[event(state,'MOVE',1,{newPosition:{x:1,y:0}}),event(state,'TURN',2,{oldPosition:{x:1,y:0},newPosition:{x:1,y:0},newDirection:'SOUTH'})],[{...state.vehicles[0],x:1,direction:'SOUTH'}])
    for(const page of pages){
      await expect(robot(page)).toHaveAttribute('data-direction','SOUTH')
      const frames=await page.evaluate(()=>window.robotFrames)
      expect(frames).toContain('1:EAST')
      expect(frames.indexOf('1:SOUTH')).toBeGreaterThan(frames.indexOf('1:EAST'))
    }
  } finally {await Promise.all(contexts.map(c=>c.close()))}
})

test('accepted queue stays read-only and follows authoritative execution through a tick',async({page})=>{
  const state=playerSnapshot();state.continuous.queue=['FORWARD_1','TURN_LEFT','LASER','U_TURN','REVERSE_1']
  await openSnapshot(page,state);await freeze(page)
  await expect(page.getByTestId('slot-1')).toContainText('FORWARD_1')
  await expect(page.getByTestId('command-track').getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Framåt',exact:true})).toBeDisabled()
  publishTick(state,[event(state,'MOVE',1,{newPosition:{x:1,y:0}})],[{...state.vehicles[0],x:1}])
  state.continuous.queue=['TURN_LEFT','LASER','U_TURN','REVERSE_1',null];state.continuous.lastExecutedCommand='FORWARD_1'
  await consumeTick(page,state)
  await expect(page.getByTestId('executed-command')).toHaveText('Framåt')
  await expect(page.getByTestId('slot-1')).toContainText('TURN_LEFT')
  await expect(page.getByTestId('slot-4')).toContainText('REVERSE_1')
  await expect(page.getByTestId('slot-5')).toContainText('Nästa')
  await expect(page.getByRole('button',{name:'Framåt',exact:true})).toBeEnabled()
})

test('long playback settles within the tick and never requests a client-owned round transition',async({page})=>{
  const state=playerSnapshot();let starts=0
  await page.route(`**/games/${state.id}/rounds**`,route=>{starts++;return route.abort()})
  await openSnapshot(page,state);await freeze(page)
  const events=Array.from({length:12},(_,i)=>event(state,'MOVE',i+1,{oldPosition:{x:i,y:0},newPosition:{x:i+1,y:0}}))
  publishTick(state,events,[{...state.vehicles[0],x:12}]);await consumeTick(page,state)
  await expect(robot(page)).toHaveAttribute('data-x','1')
  await page.clock.runFor(1600)
  await expect(robot(page)).toHaveAttribute('data-x','12')
  await expect(page.getByRole('button',{name:'Pausa',exact:true})).toHaveCount(0)
  publishTick(state,[event(state,'MOVE',1,{newPosition:{x:13,y:0}})],[{...state.vehicles[0],x:13}])
  await consumeTick(page,state);await page.clock.runFor(1600)
  await expect(robot(page)).toHaveAttribute('data-x','13');expect(starts).toBe(0)
})

test('playback removes a vehicle when the crash event is reached',async({page})=>{
  const state=playerSnapshot();await openSnapshot(page,state);await freeze(page)
  publishTick(state,[event(state,'MOVE',1,{newPosition:{x:1,y:0}}),event(state,'CRASH',2,{oldPosition:{x:1,y:0},newPosition:{x:2,y:0}})],[{...state.vehicles[0],x:2,status:'CRASHED'}])
  await consumeTick(page,state)
  await expect(robot(page)).toHaveAttribute('data-x','1')
  await page.clock.runFor(500);await expect(robot(page)).toHaveCount(0)
})

test('laser renders its beam, single-tile displacement and authoritative cardinal turn',async({page})=>{
  const state=playerSnapshot(),target={id:'target',playerId:'other',x:2,y:0,direction:'NORTH',status:'ACTIVE'}
  state.players.push({...state.players[0],id:'other',name:'Target'});state.vehicles.push(target)
  await openSnapshot(page,state);await freeze(page)
  const subject={playerId:'other',vehicleId:'target',actionType:'LASER',oldPosition:{x:2,y:0},newPosition:{x:2,y:0},oldDirection:'NORTH',newDirection:'NORTH'}
  publishTick(state,[event(state,'WEAPON_FIRED',1,{actionType:'LASER',newPosition:{x:2,y:0}}),event(state,'WEAPON_HIT',2,subject),event(state,'PUSH',3,{...subject,newPosition:{x:3,y:0}}),event(state,'TURN',4,{...subject,oldPosition:{x:3,y:0},newPosition:{x:3,y:0},newDirection:'WEST'})],[state.vehicles[0],{...target,x:3,direction:'WEST'}])
  await consumeTick(page,state)
  await expect(page.getByTestId('laser-shot')).toHaveAttribute('data-end-x','2')
  await page.clock.runFor(500)
  const rendered=page.getByTestId('player-vehicle').filter({hasText:'Target'})
  await expect(rendered).toHaveAttribute('data-x','3');await expect(rendered).toHaveAttribute('data-direction','NORTH')
  await page.clock.runFor(250);await expect(rendered).toHaveAttribute('data-direction','WEST')
})

test('finish settles its last movement, disables input and never requests another round',async({page})=>{
  const state=playerSnapshot();let starts=0
  await page.route(`**/games/${state.id}/rounds**`,route=>{starts++;return route.abort()})
  await openSnapshot(page,state);await freeze(page)
  publishTick(state,[event(state,'MOVE',1,{newPosition:{x:1,y:0}})],[{...state.vehicles[0],x:1}]);state.status='FINISHED';state.placements=[{playerId:'local',placement:1,winner:true}]
  await consumeTick(page,state);await expect(page.locator('h1 span')).toHaveText('Avslutar')
  await expect(page.getByTestId('final-standings')).toHaveCount(0)
  await page.clock.runFor(1600)
  await expect(robot(page)).toHaveAttribute('data-x','1');await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect(page.getByTestId('final-standings')).toBeVisible()
  await expect(page.getByRole('button',{name:'Framåt',exact:true})).toBeDisabled();expect(starts).toBe(0)
})

test('playback visibly applies an authoritative conveyor event',async({page})=>{
  const state=playerSnapshot();state.board.conveyors=[{position:{x:0,y:0},direction:'EAST'}]
  await openSnapshot(page,state);await freeze(page)
  await expect(robot(page)).toHaveAttribute('data-x','0')
  publishTick(state,[event(state,'CONVEYOR_MOVE',1,{newPosition:{x:1,y:0}})],[{...state.vehicles[0],x:1}]);await consumeTick(page,state)
  await expect(page.getByTestId('board-conveyor')).toHaveAttribute('data-direction','EAST')
  await expect(robot(page)).toHaveAttribute('data-x','1')
})
