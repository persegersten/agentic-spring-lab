import { expect, test } from './gameplay-test.mjs'
import { fillProgram, joinGame, startGame, withPlayerPages } from './player-pages.mjs'

test('players receive and play the same server ordered event sequence', async ({ browser }) => {
  await withPlayerPages(browser, ['per', 'alice'], async ({ per, alice }) => {
    await per.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:5173' })
    await per.goto('/')
    await per.getByRole('button', { name: 'Bjud in till nytt spel', exact: true }).click()
    await expect(per.getByRole('heading', { name: 'Spel-lobby' })).toBeVisible()
    const gameLink = await per.getByLabel('Spellänk', { exact: true }).inputValue()
    await joinGame(per, 'Per')

    await alice.goto(gameLink)
    await joinGame(alice, 'Alice')
    await startGame(per)

    await expect(per.getByRole('heading', { name: 'Planering', exact: true })).toBeVisible()
    const localPrograms = new Map()
    for (const page of [per, alice]) {
      await fillProgram(page, ['TURN_LEFT', 'FORWARD_2', 'WAIT'])
      localPrograms.set(page, await page.getByTestId('program-slot').evaluateAll(slots => slots.map(slot => slot.getAttribute('data-command'))))
    }

    for (const page of [per, alice]) {
      await expect(page.getByRole('heading', { name: 'Uppspelning', exact: true }).first()).toBeVisible()
      await expect(page.getByTestId('player-program')).toBeVisible()
      await expect(page.getByTestId('program-slot')).toHaveCount(5)
      await expect.poll(() => page.getByTestId('program-slot').evaluateAll(slots => slots.map(slot => slot.getAttribute('data-command')))).toEqual(localPrograms.get(page))
      await expect(page.getByTestId('player-program')).toHaveAttribute('data-executing', 'true')
      await expect.poll(async () => {
        const register = await page.getByTestId('current-register').textContent()
        const activeSlot = await page.locator('[data-testid="program-slot"][data-active="true"]').getAttribute('data-slot')
        return register?.match(/Register (\d) av 5/)?.[1] === activeSlot
      }).toBe(true)
      await expect(page.getByTestId('event-debug-view')).toBeVisible()
      await page.getByText('Eventsekvens (debug)', { exact: true }).click()
    }
    const perEvents = await per.getByTestId('round-event').allTextContents()
    const aliceEvents = await alice.getByTestId('round-event').allTextContents()
    expect(aliceEvents).toEqual(perEvents)
    expect(perEvents.some(event => event.includes('MOVE'))).toBe(true)
    const sequences = await per.getByTestId('round-event').evaluateAll(events =>
      events.map(event => Number(event.getAttribute('data-sequence'))))
    expect(sequences).toEqual(sequences.map((_, index) => index + 1))

    const displayedState = JSON.parse(await per.getByTestId('initial-game-state').textContent())
    expect(displayedState.board).toMatchObject({ width: 10, height: 10 })
    expect(displayedState.vehicles).toHaveLength(2)

    await per.getByRole('button', { name: 'Kopiera game-state', exact: true }).click()
    await expect(per.getByText('Game-state kopierat', { exact: true })).toBeVisible()
    const copiedState = await per.evaluate(() => navigator.clipboard.readText())
    expect(JSON.parse(copiedState)).toEqual(displayedState)
  })
})

test('local program stays read-only and follows authoritative registers through playback', async ({ page }) => {
  const gameId = '10000000-0000-0000-0000-000000000021'
  const playerId = '20000000-0000-0000-0000-000000000021'
  const vehicle = { id: 'vehicle-program', playerId, x: 0, y: 0, direction: 'EAST', status: 'ACTIVE' }
  const program = ['FORWARD_1', 'TURN_LEFT', 'LASER', 'FORWARD_2', 'TURN_RIGHT']
  const hand = [...program, 'REVERSE_1', 'U_TURN', 'FORWARD_3']
  const event = (sequence, type, registerIndex) => ({
    sequence, type, registerIndex, playerId, vehicleId: vehicle.id,
    sourcePlayerId: playerId, sourceVehicleId: vehicle.id,
    oldPosition: { x: sequence - 1, y: 0 }, newPosition: { x: sequence, y: 0 },
    oldDirection: 'EAST', newDirection: type === 'TURN' ? 'NORTH' : 'EAST',
    ...(type === 'WEAPON_FIRED' ? { actionType: 'LASER' } : {}),
  })
  const playback = [event(1, 'MOVE', 1), event(2, 'TURN', 2), event(3, 'WEAPON_FIRED', 3), event(4, 'MOVE', 4), event(5, 'TURN', 5)]
  const base = {
    id: gameId, playerId, status: 'RUNNING', roundLimit: 2,
    configuration: { maxPlayers: 2, programSize: 5, planningTimeoutSeconds: 30, joinTimeoutSeconds: 30 },
    players: [{ id: playerId, name: 'Per', score: 0, visitedCheckpoints: [], crashes: 0 }],
    board: { width: 10, height: 10, walls: [], pits: [], obstacles: [], checkpoints: [], spawnPoints: [], conveyors: [], rotators: [], controlPoints: [] },
    vehicles: [{ ...vehicle, x: 5 }], placements: [],
  }
  const planning = {
    ...base,
    shieldAvailable: true,
    round: { state: { number: 1, phase: 'PLANNING', planningDeadline: '2026-01-01T00:02:00Z', ready: { [playerId]: true }, initiative: [playerId], initialVehicles: [vehicle], initialScores: { [playerId]: 0 }, startEvents: [], playback: [] }, hand, program, shieldSelected: false },
  }
  const playing = {
    ...base,
    round: { state: { ...planning.round.state, phase: 'PLAYBACK', playback }, hand: [], program: [], shieldSelected: false },
  }
  const nextHand = ['U_TURN', 'REVERSE_1', 'FORWARD_3', 'TURN_RIGHT', 'LASER', 'FORWARD_1', 'FORWARD_2', 'TURN_LEFT']
  const nextRound = {
    ...base,
    round: { state: { number: 2, phase: 'PLANNING', planningDeadline: '2026-01-01T00:03:00Z', ready: { [playerId]: false }, initiative: [playerId], initialVehicles: base.vehicles, initialScores: { [playerId]: 0 }, startEvents: [], playback: [] }, hand: nextHand, program: [], shieldSelected: false },
  }
  let current = planning
  await page.clock.install()
  await page.addInitScript(session => localStorage.setItem(`wreckage-session:${session.gameId}`, JSON.stringify(session)),
    { gameId, playerId, token: 'test-token' })
  await page.route(`**/games/${gameId}/players/${playerId}`, route => route.fulfill({ json: current }))
  await page.route(`**/games/${gameId}/rounds?completedRound=1`, route => {
    current = nextRound
    return route.fulfill({ json: nextRound })
  })

  await page.goto(`/game/${gameId}`)
  await expect.poll(() => page.getByTestId('program-slot').evaluateAll(slots => slots.map(slot => slot.getAttribute('data-command')))).toEqual(program)
  current = playing
  await page.clock.runFor(1500)
  await expect(page.getByTestId('round-playback')).toBeVisible()
  await expect(page.getByTestId('player-program')).toHaveAttribute('data-executing', 'true')
  await expect.poll(() => page.getByTestId('program-slot').evaluateAll(slots => slots.map(slot => slot.getAttribute('data-command')))).toEqual(program)
  await expect.poll(() => page.getByTestId('program-slot').getByRole('button').evaluateAll(buttons => buttons.every(button => button.disabled))).toBe(true)
  await expect(page.getByTestId('use-shield')).toBeDisabled()
  await expect(page.getByTestId('lock-program')).toBeDisabled()

  await page.clock.runFor(1)
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveAttribute('data-slot', '1')
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()
  await page.clock.runFor(1000)
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveAttribute('data-slot', '1')
  await page.getByRole('button', { name: 'Fortsätt', exact: true }).click()
  await page.clock.runFor(350)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-event-type', 'TURN')
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveAttribute('data-slot', '2')
  await page.clock.runFor(350)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-event-type', 'WEAPON_FIRED')
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveAttribute('data-slot', '3')
  await page.clock.runFor(2000)

  await expect(page.getByTestId('round-number')).toHaveText('Round 2')
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveCount(0)
  await expect.poll(() => page.getByTestId('programming-hand').getByTestId('command-card').evaluateAll(cards => cards.map(card => card.getAttribute('data-command')))).toEqual(nextHand)
})

test('playback stays paused and automatically starts the next round when finished', async ({ page }) => {
  const gameId = '10000000-0000-0000-0000-000000000001'
  const playerId = '20000000-0000-0000-0000-000000000001'
  const vehicle = { id: 'vehicle-1', playerId, x: 0, y: 0, direction: 'EAST', status: 'ACTIVE' }
  const playback = Array.from({ length: 12 }, (_, index) => ({
    sequence: index + 1, type: 'MOVE', playerId, vehicleId: vehicle.id,
    registerIndex: Math.min(5, Math.floor(index / 3) + 1),
    sourcePlayerId: playerId, sourceVehicleId: vehicle.id,
    oldPosition: { x: index, y: 0 }, newPosition: { x: index + 1, y: 0 },
    oldDirection: 'EAST', newDirection: 'EAST',
  }))
  let polls = 0
  const state = {
    id: gameId, playerId, status: 'RUNNING', roundLimit: 7,
    configuration: { maxPlayers: 1, programSize: 5, planningTimeoutSeconds: 120, joinTimeoutSeconds: 300 },
    players: [{ id: playerId, name: 'Per' }],
    board: { width: 20, height: 20, walls: [], pits: [] },
    vehicles: [{ ...vehicle, x: 12 }],
    shieldAvailable: true,
    round: { state: { number: 1, phase: 'PLAYBACK', ready: { [playerId]: true }, initiative: [playerId], initialVehicles: [vehicle], playback }, hand: [], program: [], shieldSelected: false },
  }
  const nextState = {
    ...state,
    shieldAvailable: true,
    round: { state: { number: 2, phase: 'PLANNING', planningDeadline: '2026-01-01T00:02:00Z', ready: { [playerId]: false }, initiative: [playerId], initialVehicles: state.vehicles, initialScores: { [playerId]: 0 }, startEvents: [], playback: [] }, hand: [], program: [], shieldSelected: false },
  }
  let currentState = state
  let starts = 0
  await page.clock.install()
  await page.addInitScript(session => localStorage.setItem(`wreckage-session:${session.gameId}`, JSON.stringify(session)),
    { gameId, playerId, token: 'test-token' })
  await page.route(`**/games/${gameId}/players/${playerId}`, route => {
    polls++
    return route.fulfill({ json: currentState })
  })
  await page.route(`**/games/${gameId}/rounds?completedRound=1`, route => {
    starts++
    currentState = nextState
    return route.fulfill({ json: nextState })
  })
  await page.goto(`/game/${gameId}`)
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toBeVisible()
  await page.clock.runFor(300)
  await expect(page.getByTestId('current-register')).toContainText('Register 1 av 5')
  await expect(page.getByTestId('initial-game-state')).not.toBeVisible()
  await page.clock.runFor(1000)
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()
  const pausedSequence = await page.getByTestId('current-playback-event').getAttribute('data-sequence')
  await page.clock.runFor(3000)
  await expect.poll(() => polls).toBeGreaterThanOrEqual(3)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-sequence', pausedSequence)
  await page.getByRole('button', { name: 'Fortsätt', exact: true }).click()
  await page.clock.runFor(3000)
  await expect(page.getByRole('button', { name: 'Starta nästa runda' })).not.toBeVisible()
  await expect(page.getByTestId('round-number')).toHaveText('Round 2')
  await expect(page.getByTestId('round-start-dialog')).toContainText('Runda 2 startar')
  expect(starts).toBe(1)
  await page.clock.runFor(1800)
  await expect(page.getByTestId('round-start-dialog')).not.toBeVisible()
})

test('playback removes a vehicle exactly when its crash event is reached', async ({ page }) => {
  const gameId = '10000000-0000-0000-0000-000000000002'
  const playerId = '20000000-0000-0000-0000-000000000002'
  const vehicle = { id: 'vehicle-crash', playerId, x: 0, y: 0, direction: 'EAST', status: 'ACTIVE' }
  const playback = [
    {
      sequence: 1, type: 'MOVE', playerId, vehicleId: vehicle.id,
      sourcePlayerId: playerId, sourceVehicleId: vehicle.id,
      oldPosition: { x: 0, y: 0 }, newPosition: { x: 1, y: 0 },
      oldDirection: 'EAST', newDirection: 'EAST',
    },
    {
      sequence: 2, type: 'CRASH', playerId, vehicleId: vehicle.id,
      sourcePlayerId: playerId, sourceVehicleId: vehicle.id,
      oldPosition: { x: 1, y: 0 }, newPosition: { x: 2, y: 0 },
      oldDirection: 'EAST', newDirection: 'EAST',
    },
  ]
  const state = {
    id: gameId, playerId, status: 'RUNNING', roundLimit: 7,
    configuration: { maxPlayers: 1, programSize: 5, planningTimeoutSeconds: 120, joinTimeoutSeconds: 300 },
    players: [{ id: playerId, name: 'Per' }],
    board: { width: 2, height: 2, walls: [], pits: [] },
    vehicles: [{ ...vehicle, x: 2, status: 'CRASHED' }],
    shieldAvailable: true,
    round: { state: { number: 1, phase: 'PLAYBACK', ready: { [playerId]: true }, initiative: [playerId], initialVehicles: [vehicle], playback }, hand: [], program: [], shieldSelected: false },
  }
  const playbackTime = new Date('2026-01-01T00:00:00Z')
  await page.clock.install({ time: playbackTime })
  await page.clock.pauseAt(playbackTime)
  await page.addInitScript(session => localStorage.setItem(`wreckage-session:${session.gameId}`, JSON.stringify(session)),
    { gameId, playerId, token: 'test-token' })
  await page.route(`**/games/${gameId}/players/${playerId}`, route => route.fulfill({ json: state }))

  await page.goto(`/game/${gameId}`)
  await expect(page.getByTestId('round-playback')).toBeVisible()
  await page.clock.runFor(1)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-event-type', 'MOVE')
  await expect(page.getByTestId('player-vehicle')).toHaveAttribute('data-x', '1')
  await page.clock.runFor(250)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-event-type', 'CRASH')
  await expect(page.getByTestId('player-vehicle')).toHaveCount(0)

})

test('programming-card Laser renders its beam and both displacement steps', async ({ page }) => {
  const gameId = '10000000-0000-0000-0000-000000000012'
  const shooterId = '20000000-0000-0000-0000-000000000012'
  const targetId = '20000000-0000-0000-0000-000000000013'
  const shooter = { id: 'vehicle-shooter', playerId: shooterId, x: 0, y: 1, direction: 'EAST', status: 'ACTIVE' }
  const target = { id: 'vehicle-target', playerId: targetId, x: 2, y: 1, direction: 'NORTH', status: 'ACTIVE' }
  const event = (sequence, type, subject, oldPosition, newPosition) => ({
    sequence, type, playerId: subject.playerId, vehicleId: subject.id,
    sourcePlayerId: shooterId, sourceVehicleId: shooter.id, actionType: 'LASER', registerIndex: 1,
    oldPosition, newPosition, oldDirection: subject.direction, newDirection: subject.direction,
  })
  const playback = [
    event(1, 'WEAPON_FIRED', shooter, { x: 0, y: 1 }, { x: 2, y: 1 }),
    event(2, 'WEAPON_HIT', target, { x: 2, y: 1 }, { x: 2, y: 1 }),
    event(3, 'PUSH', target, { x: 2, y: 1 }, { x: 3, y: 1 }),
    event(4, 'PUSH', target, { x: 3, y: 1 }, { x: 4, y: 1 }),
  ]
  const state = {
    id: gameId, playerId: shooterId, status: 'RUNNING', roundLimit: 7,
    configuration: { maxPlayers: 2, programSize: 5, planningTimeoutSeconds: 30, joinTimeoutSeconds: 30 },
    players: [
      { id: shooterId, name: 'Shooter', score: 0, visitedCheckpoints: [], crashes: 0 },
      { id: targetId, name: 'Target', score: 0, visitedCheckpoints: [], crashes: 0 },
    ],
    board: { width: 6, height: 3, walls: [], pits: [], obstacles: [], checkpoints: [], spawnPoints: [], conveyors: [], rotators: [], controlPoints: [] },
    vehicles: [shooter, { ...target, x: 4 }],
    shieldAvailable: true,
    round: { state: { number: 1, phase: 'PLAYBACK', ready: { [shooterId]: true, [targetId]: true }, initiative: [shooterId, targetId], initialVehicles: [shooter, target], initialScores: { [shooterId]: 0, [targetId]: 0 }, startEvents: [], playback }, hand: [], program: [], shieldSelected: false },
  }
  await page.clock.install()
  await page.addInitScript(session => localStorage.setItem(`wreckage-session:${session.gameId}`, JSON.stringify(session)),
    { gameId, playerId: shooterId, token: 'test-token' })
  await page.route(`**/games/${gameId}/players/${shooterId}`, route => route.fulfill({ json: state }))

  await page.goto(`/game/${gameId}`)
  await page.clock.runFor(1)
  await expect(page.getByTestId('laser-shot')).toBeVisible()
  await expect(page.getByTestId('laser-shot')).toHaveAttribute('data-end-x', '2')
  await page.clock.runFor(900)
  await expect(page.getByTestId('current-playback-event')).toHaveAttribute('data-event-type', 'PUSH')
  await expect(page.getByTestId('player-vehicle').filter({ hasText: 'Target' })).toHaveAttribute('data-x', '3')
  await page.clock.runFor(350)
  await expect(page.getByTestId('player-vehicle').filter({ hasText: 'Target' })).toHaveAttribute('data-x', '4')
  await expect(page.getByTestId('player-vehicle').filter({ hasText: 'Target' })).toHaveAttribute('data-direction', 'NORTH')
})

test('finishing the last round does not request another round', async ({ page }) => {
  const gameId = '10000000-0000-0000-0000-000000000009'
  const playerId = '20000000-0000-0000-0000-000000000009'
  const vehicle = { id: 'vehicle-final', playerId, x: 0, y: 0, direction: 'NORTH', status: 'ACTIVE' }
  const finalEvent = {
    sequence: 1, type: 'MOVE', registerIndex: 5, playerId, vehicleId: vehicle.id,
    sourcePlayerId: playerId, sourceVehicleId: vehicle.id,
    oldPosition: { x: 0, y: 0 }, newPosition: { x: 0, y: 1 },
    oldDirection: 'NORTH', newDirection: 'NORTH',
  }
  const finalProgram = ['FORWARD_1', 'TURN_LEFT', 'LASER', 'TURN_RIGHT', 'FORWARD_2']
  const state = {
    id: gameId, playerId, status: 'FINISHED', roundLimit: 1,
    configuration: { maxPlayers: 1, programSize: 5, planningTimeoutSeconds: 30, joinTimeoutSeconds: 30 },
    players: [{ id: playerId, name: 'Per', score: 0, visitedCheckpoints: [], crashes: 0 }],
    board: { width: 2, height: 2, walls: [], pits: [], checkpoints: [], spawnPoints: [], conveyors: [], rotators: [], controlPoints: [] },
    vehicles: [vehicle], placements: [{ playerId, placement: 1, score: 0, checkpointsVisited: 0, crashes: 0, winner: true }],
    shieldAvailable: true,
    round: { state: { number: 1, phase: 'PLAYBACK', ready: { [playerId]: true }, initiative: [playerId], initialVehicles: [vehicle], initialScores: { [playerId]: 0 }, startEvents: [], playback: [finalEvent] }, hand: [], program: finalProgram, shieldSelected: false },
  }
  let starts = 0
  await page.clock.install()
  await page.addInitScript(session => localStorage.setItem(`wreckage-session:${session.gameId}`, JSON.stringify(session)),
    { gameId, playerId, token: 'test-token' })
  await page.route(`**/games/${gameId}/players/${playerId}`, route => route.fulfill({ json: state }))
  await page.route(`**/games/${gameId}/rounds?*`, route => { starts++; return route.abort() })

  await page.goto(`/game/${gameId}`)
  await page.clock.runFor(500)

  await expect(page.getByTestId('finished-game')).toBeVisible()
  await expect(page.getByTestId('player-program')).toBeVisible()
  await expect(page.getByTestId('player-program')).toHaveAttribute('data-executing', 'true')
  await expect(page.locator('[data-testid="program-slot"][data-active="true"]')).toHaveAttribute('data-slot', '5')
  await expect(page.getByTestId('round-start-dialog')).not.toBeVisible()
  expect(starts).toBe(0)
})

test('playback visibly applies a conveyor event',async({page})=>{const gameId='10000000-0000-0000-0000-000000000007',playerId='20000000-0000-0000-0000-000000000007',vehicle={id:'v',playerId,x:0,y:0,direction:'EAST',status:'ACTIVE'};const playback=[{sequence:1,type:'CONVEYOR_MOVE',playerId,vehicleId:'v',sourcePlayerId:playerId,sourceVehicleId:'v',oldPosition:{x:0,y:0},newPosition:{x:1,y:0},oldDirection:'EAST',newDirection:'EAST'}];const state={id:gameId,playerId,status:'RUNNING',configuration:{maxPlayers:1,programSize:5,planningTimeoutSeconds:30,joinTimeoutSeconds:30},players:[{id:playerId,name:'Per'}],board:{width:3,height:2,walls:[],pits:[],checkpoints:[],spawnPoints:[],conveyors:[{position:{x:0,y:0},direction:'EAST'}],rotators:[]},vehicles:[{...vehicle,x:1}],round:{state:{number:1,phase:'PLAYBACK',ready:{[playerId]:true},initiative:[playerId],initialVehicles:[vehicle],playback},program:[]}};await page.clock.install();await page.addInitScript(s=>localStorage.setItem(`wreckage-session:${s.gameId}`,JSON.stringify(s)),{gameId,playerId,token:'t'});await page.route(`**/games/${gameId}/players/${playerId}`,r=>r.fulfill({json:state}));await page.goto(`/game/${gameId}`);await expect(page.getByTestId('board-conveyor')).toHaveAttribute('data-direction','EAST');await page.clock.runFor(1);await expect(page.getByTestId('player-vehicle')).toHaveAttribute('data-x','1')})
