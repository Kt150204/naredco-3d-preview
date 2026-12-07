const I = ({ size = 20, children, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
)
export const IcCube = (p) => (
  <I {...p}>
    <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
    <path d="M4 7.5 12 12l8-4.5M12 12v9" />
  </I>
)
export const IcCamera = (p) => (
  <I {...p}>
    <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
    <circle cx="12" cy="13.5" r="3.5" />
  </I>
)
export const IcExpand = (p) => (
  <I {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </I>
)
export const IcShrink = (p) => (
  <I {...p}>
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </I>
)
export const IcInfo = (p) => (
  <I {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6M12 7.5v.5" />
  </I>
)
export const IcClose = (p) => (
  <I {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </I>
)
export const IcPlus = (p) => (
  <I {...p}>
    <path d="M12 5v14M5 12h14" />
  </I>
)
export const IcMinus = (p) => (
  <I {...p}>
    <path d="M5 12h14" />
  </I>
)
export const IcOrbit = (p) => (
  <I {...p}>
    <ellipse cx="12" cy="12" rx="9" ry="4" />
    <circle cx="12" cy="12" r="2" />
  </I>
)
export const IcTop = (p) => (
  <I {...p}>
    <rect x="5" y="5" width="14" height="14" rx="1" />
    <path d="M5 12h14M12 5v14" />
  </I>
)
export const IcTarget = (p) => (
  <I {...p}>
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
  </I>
)
export const IcGauge = (p) => (
  <I {...p}>
    <path d="M4 16a8 8 0 1 1 16 0" />
    <path d="m12 16 4-5" />
  </I>
)
