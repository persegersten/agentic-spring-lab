import { expect,test } from './gameplay-test.mjs'
import { createMatch,appendCommands,playerView,withPlayerPages } from './player-pages.mjs'

test('two players complete a deterministic authoritative continuous match',async({browser})=>{
  test.setTimeout(120000)
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const state=await playerView(per),aliceId=(await playerView(alice)).playerId
    let rounds=0
    for(const page of [per,alice])page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/rounds'))rounds++})
    for(const [page,commands,count] of [[per,['Vänster','Framåt'],1],[per,['Framåt','Framåt'],2],[alice,['Vänd','Framåt','Framåt'],3],[alice,['Vänster','Framåt','Framåt'],4]]){
      await appendCommands(page,commands)
      await expect.poll(async()=> (await playerView(per)).players.find(p=>p.id===aliceId).visitedCheckpoints.length,{timeout:20000}).toBe(count)
    }
    for(const page of [per,alice]){
      await expect(page.locator('h1 span')).toHaveText('Slut',{timeout:10000})
      await expect(page.getByTestId('final-standing-row')).toHaveCount(2)
      await expect(page.locator(`[data-testid="final-standing-row"][data-player-id="${aliceId}"]`).getByTestId('player-score')).toHaveText('4')
      await expect(page.locator(`[data-testid="final-standing-row"][data-player-id="${state.playerId}"]`).getByTestId('player-score')).toHaveText('0')
      expect((await playerView(page)).placements).toEqual((await playerView(per)).placements)
    }
    await per.reload();await expect(per.locator('h1 span')).toHaveText('Slut');await expect(per.getByTestId('final-standings')).toBeVisible();expect(rounds).toBe(0)
  })
})
