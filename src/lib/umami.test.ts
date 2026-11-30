import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
  trackUmamiEvent,
} from './umami'

describe('umami constants', () => {
  it('points at the self-hosted tracker', () => {
    expect(UMAMI_SCRIPT_URL).toBe('https://umami.glennsvanberg.se/script.js')
    expect(UMAMI_WEBSITE_ID).toBe('f01e9822-4853-4f5c-afa1-ad28f6782b6c')
  })
})

describe('trackUmamiEvent', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window
  })

  it('forwards events when umami is loaded', () => {
    const track = vi.fn()
    Object.assign(globalThis, {
      window: { umami: { track } },
    })

    trackUmamiEvent('signup_started', { plan: 'gratis' })
    expect(track).toHaveBeenCalledWith('signup_started', { plan: 'gratis' })
  })

  it('truncates long event names', () => {
    const track = vi.fn()
    Object.assign(globalThis, {
      window: { umami: { track } },
    })
    const longName = 'a'.repeat(80)
    trackUmamiEvent(longName)
    expect(track).toHaveBeenCalledWith('a'.repeat(64), undefined)
  })

  it('does nothing when umami is missing', () => {
    Object.assign(globalThis, { window: {} })
    expect(() => trackUmamiEvent('demo_opened')).not.toThrow()
  })

  it('swallows tracker errors', () => {
    Object.assign(globalThis, {
      window: {
        umami: {
          track: () => {
            throw new Error('umami down')
          },
        },
      },
    })
    expect(() => trackUmamiEvent('live_kiosk_click')).not.toThrow()
  })
})