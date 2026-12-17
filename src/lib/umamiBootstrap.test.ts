import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  trackFunnelEvent,
  umamiBootstrapSource,
} from './umamiBootstrap'

type ClickNode = {
  tagName: string
  getAttribute: (name: string) => string | null
}

function installSnippet(pathname: string) {
  const clickListeners: Array<(event: { target: unknown }) => void> = []
  const umamiTrack = vi.fn()
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    history: globalThis.history,
  }
  const location = {
    href: `https://qrbutik.se${pathname}`,
    pathname,
  }
  const fakeWindow = {
    __qrbutikUmamiBootstrap: 0,
    innerWidth: 1280,
    location,
    umami: { track: umamiTrack },
    addEventListener: () => undefined,
  }
  const fakeDocument = {
    referrer: '',
    addEventListener: (
      _type: string,
      listener: (event: { target: unknown }) => void,
    ) => {
      clickListeners.push(listener)
    },
  }
  const fakeHistory = {
    pushState: () => undefined,
    replaceState: () => undefined,
  }

  Object.assign(globalThis, {
    window: fakeWindow,
    document: fakeDocument,
    history: fakeHistory,
  })

  const run = new Function(umamiBootstrapSource())
  run()

  return {
    umamiTrack,
    fakeWindow,
    fakeHistory,
    click(node: ClickNode) {
      const event = {
        target: {
          closest: (selector: string) =>
            selector === '[data-umami-also]' ? node : null,
        },
      }
      for (const listener of clickListeners) listener(event)
    },
    restore() {
      Object.assign(globalThis, previous)
    },
  }
}

describe('umami bootstrap', () => {
  const source = umamiBootstrapSource()

  it('tracks demo_opened on /s/demo including after client navigation', () => {
    expect(source).toContain('demo_opened')
    expect(source).toContain('history.pushState')
    expect(source).toContain('history.replaceState')
    expect(source).toContain('popstate')
    expect(source).toContain('window.umami')
    expect(source).toContain('umami.track')
    expect(source).toContain('data-umami-also')
    expect(source).not.toContain('trackaton')
  })

  it('does not depend on the app bundle', () => {
    expect(source).not.toContain('convex/react')
    expect(source).not.toContain('useRouter')
  })
})

describe('umami bootstrap runtime', () => {
  let restore: (() => void) | undefined

  afterEach(() => {
    restore?.()
    restore = undefined
  })

  it('fires demo_opened when navigating to /s/demo', () => {
    const harness = installSnippet('/')
    restore = harness.restore

    harness.fakeWindow.location.pathname = '/s/demo'
    harness.fakeWindow.location.href = 'https://qrbutik.se/s/demo'
    harness.fakeHistory.pushState()

    expect(harness.umamiTrack).toHaveBeenCalledWith('demo_opened', {})
  })

  it('fires secondary funnel event from data-umami-also with allowlisted plan', () => {
    const harness = installSnippet('/')
    restore = harness.restore

    harness.click({
      tagName: 'A',
      getAttribute: (name) => {
        if (name === 'data-umami-event') return 'plan_selected'
        if (name === 'data-umami-event-plan') return 'gratis'
        if (name === 'data-umami-also') return 'signup_started'
        return null
      },
    })

    expect(harness.umamiTrack).toHaveBeenCalledWith('signup_started', {
      plan: 'gratis',
    })
  })

  it('ignores invalid also events and personal fields', () => {
    const harness = installSnippet('/')
    restore = harness.restore

    harness.click({
      tagName: 'A',
      getAttribute: (name) => {
        if (name === 'data-umami-event') return 'plan_selected'
        if (name === 'data-umami-event-plan') return 'event'
        if (name === 'data-umami-also') return 'not-an-event'
        if (name === 'data-email') return 'person@example.com'
        return null
      },
    })

    expect(harness.umamiTrack).not.toHaveBeenCalled()
  })
})

describe('trackFunnelEvent', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window
  })

  it('forwards an allowlisted plan and swallows tracker failures', () => {
    const umamiTrack = vi.fn((name: string) => {
      if (name === 'signup_completed') throw new Error('tracker down')
    })
    Object.assign(globalThis, {
      window: { umami: { track: umamiTrack } },
    })

    trackFunnelEvent('checkout_started', { plan: 'event' })
    trackFunnelEvent('plan_selected', { plan: 'not-a-plan' })
    expect(() => trackFunnelEvent('signup_completed')).not.toThrow()

    expect(umamiTrack).toHaveBeenCalledWith('checkout_started', { plan: 'event' })
    expect(umamiTrack).toHaveBeenCalledWith('plan_selected', undefined)
  })

  it('does nothing when umami is missing', () => {
    Object.assign(globalThis, { window: {} })
    expect(() => trackFunnelEvent('signup_started')).not.toThrow()
  })
})