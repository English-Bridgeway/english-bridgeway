import { Link } from "react-router-dom";

/**
 * The "I agree" box on sign-up (DPDP Act: consent by a clear action, with the notice one tap
 * away). Sign-up stays blocked until it is ticked.
 */
export function ConsentCheckbox({ id, checked, onChange, error }: { id: string; checked: boolean; onChange: (v: boolean) => void; error?: string }) {
  return (
    <div>
      <label htmlFor={id} className="flex items-start gap-2.5 text-sm text-body">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-primary"
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
        <span>
          I agree to the <Link to="/terms" target="_blank" className="font-semibold underline">Terms</Link> and{" "}
          <Link to="/privacy" target="_blank" className="font-semibold underline">Privacy Policy</Link>, and I am 18 or older or have my parent's or guardian's consent.
        </span>
      </label>
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-ink-900">{error}</p>}
    </div>
  );
}
