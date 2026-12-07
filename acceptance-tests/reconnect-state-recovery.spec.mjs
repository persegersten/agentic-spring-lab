import { expect, test } from './gameplay-test.mjs'
import { createMatch, appendCommands, playerView, sessionFor, joinGame, withPlayerPages } from './player-pages.mjs'

test('a player reloads the waiting lobby as the same player', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Bjud in till nytt spel', exact: true }).click()
  const joinedResponse = page.waitForResponse(response =>
    response.request().method() === 'POST' && response.url().endsWith('/players'))
  await joinGame(page, 'Per')
  const player = await (await joinedResponse).json()
  await expect(page.getByRole('listitem')).toHaveText(['Per (Human)'])
  const gameLink = await page.getByLabel('Spellänk').inputValue()
  const restoredResponse = page.waitForResponse(response =>
    response.request().method() === 'GET' && response.url().endsWith(`/players/${player.id}`))

  await page.reload()

  expect((await (await restoredResponse).json()).playerId).toBe(player.id)
  await expect(page).toHaveURL(gameLink)
  await expect(page.getByRole('listitem')).toHaveText(['Per (Human)'])
  await expect(page.getByLabel('Spelarnamn')).not.toBeVisible()
  await expect(page.getByTestId('game-board')).not.toBeVisible()
  await expect(page.getByRole('button', { name: 'Starta spelet', exact: true })).toBeDisabled()
})

test('reload restores map, identity and server-confirmed shield state',async({browser})=>{
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const before=await playerView(per)
    const response=per.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/shield'))
    await per.getByTestId('activate-shield').click();expect((await response).ok()).toBe(true)
    await per.reload()
    await expect(per.getByTestId('game-board')).toHaveAttribute('data-width','10')
    await expect(per.getByTestId('board-pit')).toHaveAttribute('data-x','4')
    expect((await sessionFor(per)).playerId).toBe(before.playerId)
    const after=await playerView(per);expect(after.shieldAvailable).toBe(false);expect(after.board).toEqual(before.board)
    await expect(per.getByTestId('activate-shield')).toBeDisabled()
    await expect(per.getByTestId('shield-status')).toHaveText(/Startar nästa tick|Aktiv|Förbrukad/)
  })
})

test('another player keeps ticking and accepting commands while one player disconnects',async({browser})=>{
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const before=await playerView(alice)
    await per.context().setOffline(true)
    try {
      await alice.reload();await expect(alice.getByTestId('player-vehicle')).toHaveCount(2)
      await appendCommands(alice,['Laser'])
      await expect.poll(async()=> (await playerView(alice)).continuous.tick,{timeout:10000}).toBeGreaterThan(before.continuous.tick)
      const after=await playerView(alice)
      expect(after.vehicles.map(v=>({id:v.id,x:v.x,y:v.y}))).toEqual(before.vehicles.map(v=>({id:v.id,x:v.x,y:v.y})))
    } finally {await per.context().setOffline(false)}
    await expect(per.getByTestId('game-board')).toBeVisible()
    expect((await sessionFor(per)).playerId).toBe(before.players.find(p=>p.name==='Per').id)
  })
})

test('reload restores accepted private commands without submitting them twice',async({browser})=>{
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const accepted=await appendCommands(per,['Laser'])
    let submissions=0
    per.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/commands'))submissions++})
    await per.reload();await expect(per.getByTestId('command-track')).toBeVisible()
    const restored=await playerView(per)
    expect(restored.playerId).toBe(accepted.playerId)
    // Account for authoritative ticks during navigation; the command is immutable until execution.
    const slot=2-(restored.continuous.tick-accepted.continuous.tick)
    expect(slot).toBeGreaterThanOrEqual(0)
    expect(restored.continuous.queue[slot]).toBe('LASER')
    await expect(per.getByTestId(`slot-${slot+1}`)).toContainText('LASER')
    expect((await playerView(alice)).continuous.queue).toEqual([null,null,null,null,null])
    expect(submissions).toBe(0)
  })
})

test('reload leaves tick advancement with the server and never requests a next round',async({browser})=>{
  await withPlayerPages(browser,['per','alice'],async({per,alice})=>{
    await createMatch(per,alice)
    const before=await playerView(per);let starts=0
    per.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/rounds'))starts++})
    await expect.poll(async()=> (await playerView(per)).continuous.tick,{timeout:10000}).toBeGreaterThan(before.continuous.tick)
    await per.reload();await expect(per.getByTestId('game-board')).toBeVisible()
    const recovered=await playerView(per)
    await expect.poll(async()=> (await playerView(per)).continuous.tick,{timeout:10000}).toBeGreaterThan(recovered.continuous.tick)
    await expect(per.getByTestId('player-vehicle')).toHaveCount(2)
    await expect(per.getByRole('button',{name:'Starta nästa runda',exact:true})).toHaveCount(0)
    expect(starts).toBe(0)
  })
})
