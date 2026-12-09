import { expect } from './gameplay-test.mjs'

// A complete public player snapshot. Individual scenarios change only their relevant fields.
export function playerSnapshot() {
  const playerId='local'
  return {id:'10000000-0000-0000-0000-000000000099',playerId,status:'RUNNING',configuration:{maxPlayers:2},placements:[],shieldAvailable:true,
    players:[{id:playerId,name:'Per',score:0,crashes:0,visitedCheckpoints:[],capturedCheckpoints:0}],
    board:{width:20,height:20,walls:[],pits:[],obstacles:[],checkpoints:[],spawnPoints:[],conveyors:[],rotators:[],controlPoints:[]},
    vehicles:[{id:'robot',playerId,x:0,y:0,direction:'EAST',status:'ACTIVE'}],round:null,
    continuous:{revision:1,tick:1,serverTime:new Date().toISOString(),nextTick:new Date(Date.now()+2000).toISOString(),intervalMillis:2000,
      queue:[null,null,null,null,null],lastExecutedCommand:'WAIT',shieldPending:false,shieldTicksRemaining:0,activeShieldPlayerIds:[]}}
}
export async function openSnapshot(page,state) {
  await page.addInitScript(session=>localStorage.setItem(`wreckage-session:${session.gameId}`,JSON.stringify(session)),
    {gameId:state.id,playerId:state.playerId,token:'fixture-token'})
  await page.route(`**/games/${state.id}/players/${state.playerId}`,route=>route.fulfill({json:state}))
  await page.goto(`/game/${state.id}`)
  await expect(page.getByTestId('game-board')).toBeVisible()
}
export function event(state,type,sequence=1,changes={}) {
  const v=state.vehicles[0]
  return {sequence,type,playerId:v.playerId,vehicleId:v.id,sourcePlayerId:v.playerId,sourceVehicleId:v.id,
    oldPosition:{x:v.x,y:v.y},newPosition:{x:v.x,y:v.y},oldDirection:v.direction,newDirection:v.direction,...changes}
}
export function publishTick(state,playback,vehicles=state.vehicles) {
  state.round={state:{number:state.continuous.tick+1,initialVehicles:structuredClone(state.vehicles),initialScores:Object.fromEntries(state.players.map(p=>[p.id,p.score])),startEvents:[],playback}}
  state.vehicles=structuredClone(vehicles);state.continuous.tick++;state.continuous.revision++
}
// Freeze at the established clock so polling and animation can be advanced separately.
export async function freeze(page) {
  await page.clock.install()
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1000))
}
export async function consumeTick(page,state) {
  await page.clock.runFor(500)
  await expect(page.getByTestId('executed-command')).toHaveAttribute('data-execution-tick',String(state.continuous.tick))
  await page.clock.runFor(20)
}
