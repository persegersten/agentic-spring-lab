import { expect,test } from './gameplay-test.mjs'
import { createMatch,appendCommands,sessionFor,withPlayerPages } from './player-pages.mjs'

test('an edge wall visibly blocks authoritative vehicle movement',async({browser})=>{
  test.setTimeout(45000)
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    await expect(per.getByTestId('board-wall')).toHaveAttribute('data-direction','NORTH')
    const session=await sessionFor(per)
    // Capture the execution response itself; the next tick legitimately replaces playback.
    const blocked=per.waitForResponse(async response=>{
      if(!response.url().endsWith(`/players/${session.playerId}`)||response.request().method()!=='GET'||!response.ok())return false
      const snapshot=await response.json()
      return snapshot.continuous?.lastExecutedCommand==='REVERSE_1'
    },{timeout:15000})
    const receipt=await appendCommands(per,['Backa'])
    const state=await (await blocked).json(),v=state.vehicles.find(v=>v.playerId===state.playerId)
    expect(state.continuous.tick).toBeGreaterThanOrEqual(receipt.continuous.tick+3)
    expect(state.continuous.lastExecutedCommand).toBe('REVERSE_1')
    expect(v).toMatchObject({x:0,y:0,direction:'SOUTH',status:'ACTIVE'})
    for(const page of [per,alice]){
      const rendered=page.getByTestId('player-vehicle').filter({hasText:'Per'})
      await expect(rendered).toHaveAttribute('data-x','0');await expect(rendered).toHaveAttribute('data-y','0')
    }
  })
})
