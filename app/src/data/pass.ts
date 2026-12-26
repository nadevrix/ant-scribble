// What this device may use today, and the pass that raises it. The server decides; this only asks and shows.
import { call, ServerError } from './server'
import { type Plan, set } from './store'

/**
 * Where this copy of the app came from. A copy from Google Play may only sell through Google Play, so it
 * shows neither the link to buy nor the box for a code.
 */
export const STORE = process.env.EXPO_PUBLIC_STORE ?? 'direct'

export async function refreshPlan(): Promise<void> {
  try {
    const { plan } = await call<{ plan: Plan }>('pass', {}, 20)
    set({ plan: plan.on ? plan : null })
  } catch {
    // Without internet the plan stays as it was: the server is the one that counts anyway.
  }
}

/** Returns '' when the code worked, or the word for what went wrong. */
export async function redeemCode(code: string): Promise<'' | 'bad_code' | 'offline' | 'failed'> {
  try {
    const { plan } = await call<{ plan: Plan }>('redeem', { code: code.trim() }, 20)
    // Pages that were waiting for tomorrow can go on now.
    set({ plan: plan.on ? plan : null, pause: '' })
    return ''
  } catch (error) {
    const code = error instanceof ServerError ? error.code : 'failed'
    return code === 'bad_code' || code === 'offline' ? code : 'failed'
  }
}
