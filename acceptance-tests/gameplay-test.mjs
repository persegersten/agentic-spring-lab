import { test as base, expect } from '@playwright/test'

// Gameplay specs exercise controls directly. Instructions specs use stock Playwright
// fixtures so first-visit help and the real preference behavior remain under test.
async function dismissAutomaticInstructions(context) {
  await context.addInitScript(()=>localStorage.setItem('wreckage-instructions-hidden','true'))
}

export const test = base.extend({
  context: async({context},use)=>{
    await dismissAutomaticInstructions(context)
    await use(context)
  },
})
export { expect }

export async function createPlayerContext(browser,options) {
  const context=await browser.newContext(options)
  await dismissAutomaticInstructions(context)
  return context
}
