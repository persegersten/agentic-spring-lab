import { expect,test } from './gameplay-test.mjs'
import { playerSnapshot,openSnapshot,event,publishTick,freeze,consumeTick } from './snapshot-fixture.mjs'

test('flag standings follow authoritative checkpoint capture rather than internal points',async({page})=>{
  const state=playerSnapshot();state.board.checkpoints=[1,2,3,4].map(order=>({id:`CP${order}`,order,position:{x:order,y:0}}))
  await openSnapshot(page,state);await freeze(page)
  await expect(page.getByTestId('player-score')).toHaveText('0')
  publishTick(state,[event(state,'MOVE',1,{newPosition:{x:1,y:0}}),event(state,'SCORE_CHANGED',2,{oldPosition:{x:1,y:0},newPosition:{x:1,y:0},oldScore:0,newScore:2,scoreDelta:2,scoreReason:'CHECKPOINT',checkpointId:'CP1'})],[{...state.vehicles[0],x:1}])
  state.players[0].score=2;state.players[0].visitedCheckpoints=['CP1'];state.players[0].capturedCheckpoints=1
  await consumeTick(page,state)
  // Cell-entry captures are reflected immediately by the authoritative snapshot.
  await page.clock.runFor(500)
  await expect(page.getByTestId('player-score')).toHaveText('1')
  await expect(page.getByTestId('checkpoint-progress')).toContainText('Flaggor: 1 / 4')
  await expect(page.locator('[data-testid="flag-status"][data-checkpoint-id="CP1"]')).toHaveAttribute('data-owner-id','local')
})

test('control point and conveyor remain visible while internal points never change flag standings',async({page})=>{
  const state=playerSnapshot();state.board.conveyors=[{position:{x:0,y:0},direction:'EAST'}];state.board.controlPoints=[{x:1,y:0}]
  await openSnapshot(page,state);await freeze(page)
  publishTick(state,[event(state,'CONVEYOR_MOVE',1,{newPosition:{x:1,y:0}}),event(state,'SCORE_CHANGED',2,{oldScore:0,newScore:1,scoreDelta:1,scoreReason:'CONTROL_POINT'})],[{...state.vehicles[0],x:1}]);state.players[0].score=1
  await consumeTick(page,state)
  await expect(page.getByTestId('board-control-point')).toHaveAttribute('data-x','1')
  await expect(page.getByTestId('player-vehicle')).toHaveAttribute('data-x','1')
  await expect(page.getByTestId('player-score')).toHaveText('0')
  await page.clock.runFor(1600);await expect(page.getByTestId('player-score')).toHaveText('0')
})
