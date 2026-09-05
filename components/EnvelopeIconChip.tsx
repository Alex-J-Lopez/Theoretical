type EnvelopeIconChipProps = {
  groupName: string;
};

/**
 * Circular icon chip for an envelope card. Picks a glyph from the envelope's
 * group name (keyword match) and falls back to a wallet for unknown groups.
 * Decorative only — not focusable or announced to screen readers.
 */
export function EnvelopeIconChip({ groupName }: EnvelopeIconChipProps) {
  const name = groupName.toLowerCase();

  let icon;
  if (/rent|utilit|hous|mortgage|phone/.test(name)) {
    icon = <HomeIcon />;
  } else if (/grocer|food|dining|eat/.test(name)) {
    icon = <CartIcon />;
  } else if (/transport|car|gas|fuel|commute|vehicle/.test(name)) {
    icon = <CarIcon />;
  } else if (/entertain|fun|leisure|hobby/.test(name)) {
    icon = <ClapperIcon />;
  } else if (/invest|saving|ira|wedding|debt|loan|emergency/.test(name)) {
    icon = <PiggyIcon />;
  } else {
    icon = <WalletIcon />;
  }

  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-background text-muted"
    >
      {icon}
    </span>
  );
}

function HomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.5L10 3l6.5 5.5M5 7.5V16a1 1 0 001 1h8a1 1 0 001-1V7.5M8.5 17v-4.5h3V17"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3 4h2l2 9h8.5l1.5-6.5H6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="16.5" r="1" fill="currentColor" />
      <circle cx="13.5" cy="16.5" r="1" fill="currentColor" />
    </svg>
  );
}

function CarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10l1.3-3.4A1.5 1.5 0 016.7 5.5h6.6a1.5 1.5 0 011.4 1.1L16 10M4 10h12a1.5 1.5 0 011.5 1.5v2.5a1 1 0 01-1 1H15a1 1 0 01-1-1v-.5H6v.5a1 1 0 01-1 1H3.5a1 1 0 01-1-1v-2.5A1.5 1.5 0 014 10Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClapperIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="7.5" width="14" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3.5 7.5L16.5 5l-.4-1.9a1 1 0 00-1.2-.8L2.7 4.6a1 1 0 00-.8 1.2L3.5 7.5ZM8 6.9l2.5-1.8M12 6l2.5-1.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PiggyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6.5 4.5a5.5 5.5 0 019.5 3.7v4.6a2 2 0 01-2 2H13v1a1 1 0 01-2 0v-1H9v1a1 1 0 01-2 0v-1H7a4.5 4.5 0 01-4-4.5c0-1.4.8-2.6 2-3.3a5.5 5.5 0 011.5-2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M10 6.5v.01" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M16 8.5h.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function WalletIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="5.5" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3 8h14" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13.5 11.5h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
