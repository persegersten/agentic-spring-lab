import { expect,test } from './gameplay-test.mjs'
import { createMatch,appendCommands,playerView,sessionFor,withPlayerPages } from './player-pages.mjs'

test('accepted commands are immutable and each player sees only their own future queue',async({browser})=>{
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const receipt=await appendCommands(per,['Laser'])
    expect(receipt.continuous.queue).toEqual([null,null,'LASER',null,null])
    await expect(per.getByTestId('command-track').getByRole('button')).toHaveCount(0)
    const other=await playerView(alice);expect(other.continuous.queue).toEqual([null,null,null,null,null])
    for(const slot of [3,4,5])await expect(alice.getByTestId(`slot-${slot}`)).toContainText(slot===3?'Nästa':'Ledig')
    const owner=await sessionFor(per),peer=await sessionFor(alice)
    const denied=await alice.request.get(`/games/${owner.gameId}/players/${owner.playerId}`,{headers:{'X-Player-Token':peer.token}})
    expect(denied.status()).toBe(403)
    await expect(per.getByRole('button',{name:'Lås program',exact:true})).toHaveCount(0)
  })
})
