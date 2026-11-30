export const UMAMI_SCRIPT_URL = 'https://umami.glennsvanberg.se/script.js'
export const UMAMI_WEBSITE_ID = 'f01e9822-4853-4f5c-afa1-ad28f6782b6c'

type UmamiTracker = {
  track?: (event: string, data?: Record<string, unknown>) => void
}

type UmamiWindow = Window & {
  umami?: UmamiTracker
}

/**
 * Failure-safe Umami custom event. No-op when the script has not loaded.
 */
export function trackUmamiEvent(
  name: string,
  data?: Record<string, unknown>,
): void {
  try {
    if (typeof window === 'undefined' || !name) return
    const umami = (window as UmamiWindow).umami
    if (typeof umami?.track !== 'function') return
    umami.track(String(name).substring(0, 64), data)
  } catch {
    // Analytics must never break the page.
  }
}