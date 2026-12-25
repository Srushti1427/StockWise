import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

/**
 * Simple click/hover tooltip for explaining terms to non-technical users.
 */
function HelpTooltip({ text, label = 'Help' }) {
  const [open, setOpen] = useState(false);

  if (!text) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-sw-muted hover:bg-sw-mint hover:text-sw-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sw-forest"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-56 -translate-x-1/2 rounded-xl border border-sw-border bg-sw-charcoal px-3 py-2 text-xs font-normal leading-relaxed text-white shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

export default HelpTooltip;

