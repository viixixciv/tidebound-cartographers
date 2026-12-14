// icons.js — original inline-SVG silhouettes, one per class, drawn in
// code so the game ships no image assets and stays fully offline.
// Each class reads by shape first, colour second: tripod, bow, shield,
// wave-staff against crab, spitter-sac, lancer, mortar and armoured shell.

const PATHS = {
  surveyor: `
    <circle cx="24" cy="13" r="6" fill="none" stroke-width="3.4"/>
    <path d="M24 19 L14 40 M24 19 L24 41 M24 19 L34 40" fill="none" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="24" cy="13" r="2.2" fill="currentColor" stroke="none"/>`,
  ranger: `
    <path d="M14 5 Q34 24 14 43" fill="none" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M14 5 L14 43" fill="none" stroke-width="1.8"/>
    <path d="M8 24 L38 24 M31 17 L39 24 L31 31" fill="none" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  warden: `
    <path d="M24 4 L39 9 V24 Q39 38 24 44 Q9 38 9 24 V9 Z" fill="currentColor" fill-opacity="0.28" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M24 11 V37 M15 19 H33" fill="none" stroke-width="3" stroke-linecap="round"/>`,
  tidecaller: `
    <path d="M30 4 L26 42" fill="none" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M6 16 Q12 10 18 16 T30 16 M6 26 Q12 20 18 26 T30 26 M6 36 Q12 30 18 36 T30 36" fill="none" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="31" cy="7" r="3.4" fill="currentColor" stroke="none"/>`,
  skitter: `
    <ellipse cx="24" cy="26" rx="11" ry="8" fill="currentColor" fill-opacity="0.3" stroke-width="3"/>
    <path d="M14 22 L5 14 M13 28 L4 28 M15 33 L7 40 M34 22 L43 14 M35 28 L44 28 M33 33 L41 40" fill="none" stroke-width="3" stroke-linecap="round"/>
    <circle cx="20" cy="17" r="2.4" fill="currentColor" stroke="none"/>
    <circle cx="28" cy="17" r="2.4" fill="currentColor" stroke="none"/>`,
  spitter: `
    <path d="M24 6 Q38 18 36 30 Q34 43 24 43 Q14 43 12 30 Q10 18 24 6 Z" fill="currentColor" fill-opacity="0.3" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="24" cy="27" r="6" fill="none" stroke-width="3"/>
    <circle cx="24" cy="27" r="2" fill="currentColor" stroke="none"/>`,
  bulwark: `
    <path d="M7 38 Q7 14 24 9 Q41 14 41 38 Z" fill="currentColor" fill-opacity="0.32" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M15 38 Q16 20 24 15 Q32 20 33 38 M7 29 H41" fill="none" stroke-width="2.8"/>
    <circle cx="18" cy="24" r="2" fill="currentColor" stroke="none"/>
    <circle cx="30" cy="24" r="2" fill="currentColor" stroke="none"/>`,
  lancer: `
    <path d="M10 42 L34 8 M34 8 L28 9 M34 8 L33 15" fill="none" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M14 34 Q24 28 34 34 L32 42 H16 Z" fill="currentColor" fill-opacity="0.3" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="2.4" fill="currentColor" stroke="none"/>`,
  mortar: `
    <path d="M18 40 L30 14 L38 18 L28 42 Z" fill="currentColor" fill-opacity="0.3" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="36" cy="9" r="4" fill="none" stroke-width="3"/>
    <path d="M12 43 H40 M16 43 L20 36 M34 43 L30 36" fill="none" stroke-width="3.2" stroke-linecap="round"/>`,
  leviathan: `
    <path d="M4 30 Q12 18 20 28 T36 28 T46 24 L44 38 Q34 44 24 40 Q10 44 4 38 Z" fill="currentColor" fill-opacity="0.4" stroke-width="3" stroke-linejoin="round"/>
    <path d="M8 22 Q14 8 26 10 Q38 12 40 22" fill="none" stroke-width="3.4" stroke-linecap="round"/>
    <circle cx="24" cy="24" r="5" fill="none" stroke-width="3"/>
    <circle cx="24" cy="24" r="2" fill="currentColor" stroke="none"/>
    <path d="M14 36 L18 41 M24 38 L28 43 M34 36 L38 41" fill="none" stroke-width="2.8" stroke-linecap="round"/>`,
  lighthouse: `
    <path d="M19 44 L22 18 H26 L29 44 Z" fill="currentColor" fill-opacity="0.85" stroke="none"/>
    <path d="M17 30 H31 M18.5 37 H29.5" stroke="#123" stroke-width="2.6"/>
    <rect x="19" y="10" width="10" height="8" rx="1.5" fill="currentColor" stroke="none"/>
    <path d="M15 14 L4 8 M33 14 L44 8 M15 15 L5 20 M33 15 L43 20" stroke-width="2.4" stroke-linecap="round"/>`,
};

export function iconSvg(kind, color) {
  const body = PATHS[kind] || PATHS.surveyor;
  return `<svg viewBox="0 0 48 48" aria-hidden="true" style="color:${color}" stroke="${color}">${body}</svg>`;
}

export function lighthouseSvg(lit) {
  return iconSvg('lighthouse', lit ? '#ffd166' : '#e8e3d3');
}
