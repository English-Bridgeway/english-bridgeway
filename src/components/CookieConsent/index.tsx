import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Cookie } from "lucide-react";
import { Button } from "../Button";
import { storage } from "../../utils/storage";

// Cookie consent (DPDP Act: consent must be free, specific and as easy to withdraw as to give).
// Essential storage (sign-in, progress, this choice) is always on. Anything optional, such as
// analytics added later, must check hasConsent("analytics") before it runs.

const KEY = "eb-cookie-consent";
/** Raise when the Cookie Policy's optional categories change, so everyone is asked again. */
const VERSION = 1;
const OPEN_EVENT = "eb:cookie-settings";

export interface CookieChoice {
  version: number;
  analytics: boolean;
  /** When the choice was made (ISO). */
  at: string;
}

const readChoice = (): CookieChoice | null => {
  const c = storage.get<CookieChoice | null>(KEY, null);
  return c && c.version === VERSION ? c : null;
};

/** True only when the visitor has allowed this optional category. */
export function hasConsent(category: "analytics"): boolean {
  return readChoice()?.[category] === true;
}

/** Opens the banner again (the footer's "Cookie settings" link). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function CookieConsent() {
  // Drawn only in the browser, after hydration, so the server-rendered page stays identical.
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const choice = readChoice();
    if (!choice) setOpen(true);
    const reopen = () => {
      setAnalytics(readChoice()?.analytics ?? false);
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  if (!open) return null;

  const save = (allowAnalytics: boolean) => {
    storage.set<CookieChoice>(KEY, { version: VERSION, analytics: allowAnalytics, at: new Date().toISOString() });
    setOpen(false);
    setDetails(false);
  };

  return (
    <section role="dialog" aria-modal="false" aria-labelledby="cookie-title"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-xl border border-line bg-white p-5 shadow-xl sm:inset-x-6 sm:bottom-6">
      <div className="flex items-start gap-3">
        <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="cookie-title" className="font-semibold text-ink-900">Cookies and your privacy</h2>
          <p className="mt-1 text-sm text-muted">
            We use essential cookies and browser storage to keep you signed in and save your progress. With your permission we may also use analytics to improve our lessons. We never use advertising cookies.{" "}
            <Link to="/cookies" className="font-semibold text-ink-800 underline">Cookie Policy</Link> · <Link to="/privacy" className="font-semibold text-ink-800 underline">Privacy Policy</Link>
          </p>
          {details && (
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex items-start gap-3 rounded-lg bg-ink-50 p-3">
                <input type="checkbox" checked disabled className="mt-1" aria-describedby="ck-essential" id="ck-essential-box" />
                <label htmlFor="ck-essential-box"><span className="font-semibold">Essential</span> <span id="ck-essential" className="text-muted">Sign-in, progress, settings and payment security. Always on.</span></label>
              </li>
              <li className="flex items-start gap-3 rounded-lg bg-ink-50 p-3">
                <input type="checkbox" id="ck-analytics" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="mt-1" />
                <label htmlFor="ck-analytics"><span className="font-semibold">Analytics</span> <span className="text-muted">Anonymous counts of which pages and lessons are used. Off unless you allow it.</span></label>
              </li>
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => save(true)}>Accept all</Button>
            <Button size="sm" variant="outline" onClick={() => save(false)}>Essential only</Button>
            {details
              ? <Button size="sm" variant="ghost" onClick={() => save(analytics)}>Save my choice</Button>
              : <Button size="sm" variant="ghost" onClick={() => setDetails(true)}>Choose</Button>}
          </div>
        </div>
      </div>
    </section>
  );
}
