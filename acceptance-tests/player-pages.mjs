import { createPlayerContext, expect } from './gameplay-test.mjs'

export async function joinGame(page, name) {
  await page.getByLabel('Spelarnamn', { exact: true }).fill(name)
  await page.getByRole('button', { name: 'Gå med', exact: true }).click()
}

export async function startGame(page) {
  await page.getByRole('button', { name: 'Starta spelet', exact: true }).click()
}

export async function withPlayerPages(browser, playerNames, runScenario) {
  const players = {}
  const contexts = []

  try {
    for (const playerName of playerNames) {
      const context = await createPlayerContext(browser)
      contexts.push(context)
      players[toPropertyName(playerName)] = await context.newPage()
    }

    await runScenario(players)
  } finally {
    await Promise.all(contexts.map((context) => context.close()))
  }
}

function toPropertyName(playerName) {
  return playerName.replace(/\s+(.)/g, (_, character) => character.toUpperCase())
}

export async function createMatch(first,second) {
  await first.goto('/')
  await first.getByRole('button',{name:'Bjud in till nytt spel',exact:true}).click()
  const link=await first.getByLabel('Spellänk',{exact:true}).inputValue()
  await joinGame(first,'Per');await second.goto(link);await joinGame(second,'Alice');await startGame(first)
  for(const page of [first,second]){
    await page.waitForURL(link.replace(/\/lobby$/,''))
    await expect(page.getByTestId('game-board')).toBeVisible()
  }
}
export async function sessionFor(page) {
  return page.evaluate(()=>JSON.parse(localStorage.getItem(`wreckage-session:${location.pathname.split('/')[2]}`)))
}
export async function playerView(page) {
  const session=await sessionFor(page)
  const response=await page.request.get(`/games/${session.gameId}/players/${session.playerId}`,{headers:{'X-Player-Token':session.token}})
  expect(response.ok()).toBe(true)
  return response.json()
}
export async function appendCommands(page,labels) {
  let receipt
  for(const label of labels){
    const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/commands'))
    await page.getByRole('button',{name:label,exact:true}).click()
    const accepted=await response;expect(accepted.ok()).toBe(true);receipt=await accepted.json()
  }
  return receipt
}
