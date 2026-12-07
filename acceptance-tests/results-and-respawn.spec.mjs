import { expect, test } from './gameplay-test.mjs'
import { playerSnapshot, openSnapshot } from './snapshot-fixture.mjs'

test('finished game shows authoritative shared placements and flag counts, hiding internal scores',async({page})=>{
  const state=playerSnapshot();state.status='FINISHED'
  state.board.checkpoints=[{id:'CP1',order:1,position:{x:1,y:1}},{id:'CP2',order:2,position:{x:2,y:1}}]
  state.players=[{...state.players[0],score:37,crashes:9,visitedCheckpoints:['CP1'],capturedCheckpoints:1},
    {...state.players[0],id:'other',name:'Alice',score:2,crashes:3,visitedCheckpoints:['CP2'],capturedCheckpoints:1}]
  state.placements=[{playerId:'local',placement:1,winner:true},{playerId:'other',placement:1,winner:true}]
  await openSnapshot(page,state)
  await expect(page.locator('h1 span')).toHaveText('Slut')
  await expect(page.getByTestId('draw-result')).toContainText('Delad vinst')
  await expect(page.getByTestId('player-placement')).toHaveText(['1','1'])
  await expect(page.getByTestId('player-score')).toHaveText(['1','1'])
  await expect(page.getByLabel('Vinnare',{exact:true})).toHaveCount(2)
  await expect(page.getByTestId('final-standings')).not.toContainText('37')
  await expect(page.getByTestId('final-standings')).not.toContainText('Krascher')
})

test('crashed player cannot submit commands and authoritative respawn restores the same player',async({page})=>{
  const state=playerSnapshot();state.vehicles[0].status='CRASHED'
  await openSnapshot(page,state)
  await expect(page.getByTestId('queue-status')).toContainText('Kraschad')
  await expect(page.getByRole('button',{name:'Framåt',exact:true})).toBeDisabled()
  await expect(page.getByTestId('player-vehicle')).toHaveCount(0)
  state.vehicles[0].status='ACTIVE';state.continuous.tick++;state.continuous.revision++
  await expect(page.getByTestId('player-vehicle')).toHaveAttribute('data-player-id','local')
  await expect(page.getByRole('button',{name:'Framåt',exact:true})).toBeEnabled()
})
