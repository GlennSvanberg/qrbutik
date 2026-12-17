import { trackUmamiEvent } from './umami'

export const FUNNEL_EVENTS = [
  'signup_started',
  'signup_completed',
  'demo_opened',
  'live_kiosk_click',
  'checkout_started',
  'plan_selected',
] as const

export type FunnelEventName = (typeof FUNNEL_EVENTS)[number]

export const ANALYTICS_PLANS = ['gratis', 'event', 'season'] as const

export type AnalyticsPlan = (typeof ANALYTICS_PLANS)[number]

/**
 * Inline bootstrap for SPA-only analytics that Umami's script does not cover:
 * `demo_opened` on client navigations to `/s/demo`, and secondary funnel clicks
 * via `data-umami-also`. Primary click events use `data-umami-event` on elements.
 */
export function umamiBootstrapSource(): string {
  return `(function(){
    if (window.__qrbutikUmamiBootstrap) return;
    window.__qrbutikUmamiBootstrap = 1;
    var lastPath = "";
    var funnelEvents = ${JSON.stringify([...FUNNEL_EVENTS])};
    function allowedPlan(value) {
      if (value === "gratis" || value === "event" || value === "season") return value;
      return "";
    }
    function trackUmami(name, extra) {
      try {
        if (!name) return;
        var umami = window.umami;
        if (!umami || typeof umami.track !== "function") return;
        var safe = {};
        if (extra && extra.plan) {
          var plan = allowedPlan(extra.plan);
          if (plan) safe.plan = plan;
        }
        umami.track(String(name).substring(0, 64), safe);
      } catch (e) {}
    }
    function onPathChange() {
      try {
        var path = window.location.pathname || "/";
        if (path === lastPath) return;
        lastPath = path;
        if (path === "/s/demo") trackUmami("demo_opened");
      } catch (e) {}
    }
    onPathChange();
    var pushState = history.pushState;
    var replaceState = history.replaceState;
    history.pushState = function() {
      var result = pushState.apply(this, arguments);
      onPathChange();
      return result;
    };
    history.replaceState = function() {
      var result = replaceState.apply(this, arguments);
      onPathChange();
      return result;
    };
    window.addEventListener("popstate", onPathChange);
    document.addEventListener("click", function(event) {
      try {
        var node = event.target && event.target.closest && event.target.closest("[data-umami-also]");
        if (!node) return;
        var also = node.getAttribute("data-umami-also") || "";
        if (funnelEvents.indexOf(also) === -1) return;
        var primary = node.getAttribute("data-umami-event") || "";
        if (also === primary) return;
        var plan = allowedPlan(node.getAttribute("data-umami-event-plan"));
        trackUmami(also, plan ? { plan: plan } : {});
      } catch (e) {}
    }, true);
  })()`
}

export function isAnalyticsPlan(value: string): value is AnalyticsPlan {
  return (ANALYTICS_PLANS as ReadonlyArray<string>).includes(value)
}

/**
 * Failure-safe funnel event. Drops anything except an allowlisted plan name.
 */
export function trackFunnelEvent(
  name: FunnelEventName,
  metadata?: { plan?: string },
): void {
  try {
    if (typeof window === 'undefined') return
    const plan = metadata?.plan
    const safePlan = plan && isAnalyticsPlan(plan) ? { plan } : undefined
    trackUmamiEvent(name, safePlan)
  } catch {
    // Analytics must never break the page.
  }
}