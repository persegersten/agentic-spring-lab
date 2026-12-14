import { test, expect } from '@playwright/test'
import { statusBackend } from './status-backend.mjs'

// Own a real backend process and retain only the independent statistics database.
test('public statistics cover lifecycle, manual refresh, grouping and a real process restart', async ({ browser, request }, testInfo) => {
  test.setTimeout(240_000)
  const backend = statusBackend()
  const context = await browser.newContext()
  const page = await context.newPage()
  let statusCalls = 0
  let expectedCalls = 0
  async function checkCalls() {
    expectedCalls++
    await expect(page.getByText(`Status-page calls: ${expectedCalls}`, { exact: true })).toBeVisible()
  }
  async function refresh() {
    await page.reload()
    await checkCalls()
  }
  page.on('request', request => { if (new URL(request.url()).pathname === '/status/') statusCalls++ })
  async function post(url, options) {
    const response = await request.post(url, options)
    expect(response.ok(), await response.text()).toBeTruthy()
    return response.json()
  }
  async function totals(started, finished) {
    await expect(page.getByText(`Started games: ${started}`, { exact: false })).toBeVisible()
    await expect(page.getByText(`Finished games: ${finished}`, { exact: false })).toBeVisible()
  }
  try {
    await backend.start()
    await page.goto('/status/')
    await checkCalls()
    await expect(page.getByRole('heading', { name: 'Wreckage statistics' })).toBeVisible()
    await totals(0, 0)
    await expect(page.getByRole('button')).toHaveCount(0)
    // Supporting requests and non-page methods must not add calls.
    expect((await request.head('/status/')).ok()).toBe(true)
    expect((await request.get('/status', { maxRedirects: 0 })).status()).toBe(302)
    expect((await request.get('/@vite/client')).ok()).toBe(true)
    await request.get('/favicon.ico')
    await request.get('/games/running')
    // Automated callers use the same public HTML retrieval as browsers.
    for (let index = 0; index < 2; index++) {
      const response = await request.get('/status/')
      expect(response.status()).toBe(200)
      expect(response.headers()['cache-control']).toBe('no-store')
      expectedCalls++
      expect(await response.text()).toContain(`Status-page calls: <strong>${expectedCalls}</strong>`)
    }
    const timestamp = await page.locator('time').getAttribute('datetime')
    const lobby = await post('/games')
    const id = lobby.id
    const host = await post(`/games/${id}/players`, { data: { name: 'Host' }, headers: { 'X-Host-Token': lobby.hostToken } })
    await post(`/games/${id}/bots`, { headers: { 'X-Player-Id': host.id, 'X-Player-Token': host.token } })
    await refresh()
    await totals(0, 0)
    await post(`/games/${id}/start`, { headers: { 'X-Host-Token': lobby.hostToken } })
    await refresh()
    await totals(1, 0)
    await expect(page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: '2', exact: true }) })).toHaveText('210')
    for (const scenario of ['FINAL_TIE', 'LIMIT_ZERO']) {
      const fixture = await post(`/games/test-fixtures/flags?scenario=${scenario}`)
      if (scenario === 'FINAL_TIE') {
        for (const session of fixture.sessions) {
          await post(`/games/${fixture.gameId}/commands`, {
            headers: { 'X-Player-Id': session.playerId, 'X-Player-Token': session.token },
            data: { command: 'FORWARD_1', requestId: crypto.randomUUID() },
          })
        }
      }
      const done = await post(`/games/test-fixtures/flags/${fixture.gameId}/ticks?count=${scenario === 'FINAL_TIE' ? 3 : 1}`)
      expect(done.status).toBe('FINISHED')
      await post(`/games/test-fixtures/flags/${fixture.gameId}/ticks?count=2`)
    }
    await refresh()
    await totals(3, 2)
    const before = await request.get(`/games/${id}`)
    const beforeGame = await before.json()
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.screenshot({ path: testInfo.outputPath('status-desktop.png'), fullPage: true })
    await page.setViewportSize({ width: 375, height: 812 })
    await expect(page.getByRole('table')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('status-mobile.png'), fullPage: true })
    const callsBefore = statusCalls
    await page.waitForTimeout(1200)
    expect(statusCalls).toBe(callsBefore)
    await expect(page.getByText(`Status-page calls: ${expectedCalls}`, { exact: true })).toBeVisible()
    const unchanged = await request.get(`/games/${id}`)
    expect(await unchanged.json()).toEqual(beforeGame)
    await backend.stop()
    await backend.start()
    const lost = await request.get(`/games/${id}`)
    expect(lost.status()).toBe(404)
    await refresh()
    await totals(3, 2)
    await expect(page.locator('time')).toHaveAttribute('datetime', timestamp)
    const added = await post('/games/test-fixtures/flags?scenario=LIMIT_ZERO')
    await post(`/games/test-fixtures/flags/${added.gameId}/ticks`)
    await refresh()
    await totals(4, 3)
    await expect(page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: '2', exact: true }) })).toHaveText('243')
  } finally {
    await context.close()
    await backend.stop()
    await testInfo.attach('backend log path', { body: backend.logPath })
  }
})
