import { raw } from './html.js'

// One set, drawn on a 24px grid with a 1.75 stroke.
const PATHS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  bookmark: '<path d="M6.5 4h11v16.5L12 16l-5.5 4.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', external: '<path d="M8 6h10v10M18 6 6 18"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', minus: '<path d="M6 12h12"/>', alert: '<path d="M12 4 2.8 20h18.4zM12 10v4.5M12 17.2v.1"/>',
  filter: '<path d="M4 6.5h16M7 12h10M10 17.5h4"/>', share: '<path d="M12 15V3.5M8 7l4-3.5L16 7M5 12v8h14v-8"/>',
  download: '<path d="M12 3.5V15M8 11.5l4 3.5 4-3.5M5 19.5h14"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5v-1h-11v11h1"/>', book: '<path d="M5 4.5h6a1.5 1.5 0 0 1 1 1.5v14a2 2 0 0 0-1.500-1.500H5zM19 4.500h-6A1.500 1.500 0 0 0 12 6v14a2 2 0 0 1 1.500-1.500H19z"/>',
  code: '<path d="m8.500 7-5 5 5 5M15.500 7l5 5-5 5"/>',
  'check-square': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12.500 3 3 5-6.500"/>',
  notebook: '<path d="M7 3.500h11.500v17H7zM4.500 8H7M4.500 12H7M4.500 16H7M10.500 8h4.500M10.500 12h4.500"/>', pen: '<path d="m4 20 1-4.500L16.500 4l3.500 3.500L8.500 19z"/>',
  message: '<path d="M4 5h16v11.500h-9L6.500 20v-3.500H4z"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5.500 5 11.500 0 17-5-5.500-5-11.500 0-17z"/>',
  folder: '<path d="M3.500 6h6l2 2.500h9V19h-17z"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>',
  wallet: '<path d="M4 7.500V18a1.500 1.500 0 0 0 1.500 1.500H20v-11H5.500A1.500 1.500 0 0 1 5.500 5H18M16 14h.1"/>',
  shapes: '<circle cx="7.500" cy="7.500" r="3.700"/><path d="M14 4h6.500v6.500H14zM12 13l4.500 7.500h-9z"/>', brush: '<path d="M20 4 10.500 13.500M9 12.500c-3 0-3.500 2-3.500 4S4.500 19.500 3.500 20c5 .800 8.500-1 8.500-4.500z"/>',
  camera: '<path d="M3.500 7.500h4L9 5h6l1.500 2.500h4V19h-17z"/><circle cx="12" cy="13" r="3.200"/>', video: '<rect x="3" y="6" width="12.500" height="12" rx="2"/><path d="m15.500 10.500 5.500-3v9l-5.500-3z"/>',
  music: '<circle cx="7" cy="17.500" r="2.800"/><circle cx="17" cy="15.500" r="2.800"/><path d="M9.800 17.500V6l10-2v11.500"/>', cube: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
  play: '<circle cx="12" cy="12" r="8.500"/><path d="m10 8.500 5.500 3.500-5.500 3.500z"/>', gamepad: '<path d="M7.500 7h9a4.500 4.500 0 0 1 4.300 5.500l-1 4.500c-.500 2-2.800 2-3.800.500L14.500 15h-5L8 17.500c-1 1.500-3.300 1.500-3.800-.500l-1-4.500A4.500 4.500 0 0 1 7.500 7zM8 9.500v3M6.500 11h3M16 11h.1"/>',
  spark: '<path d="M12 3.500 13.800 10l6.700 2-6.700 2L12 20.500 10.200 14l-6.700-2 6.700-2z"/>', chip: '<rect x="6.500" y="6.500" width="11" height="11" rx="2"/><path d="M10 3v3.500M14 3v3.500M10 17.500V21M14 17.500V21M3 10h3.500M3 14h3.500M17.500 10H21M17.500 14H21"/>',
  chart: '<path d="M4 4v16h16M8.500 16v-4M12.500 16V8M16.500 16v-6"/>', database: '<ellipse cx="12" cy="6" rx="7.500" ry="2.800"/><path d="M4.500 6v12c0 3.700 15 3.700 15 0V6M4.500 12c0 3.700 15 3.700 15 0"/>',
  flask: '<path d="M9.500 3.500h5M10.500 3.500v6L5 19a1 1 0 0 0 1 1.500h12a1 1 0 0 0 1-1.500l-5.500-9.500v-6M7.500 15h9"/>', cap: '<path d="m2.500 9.500 9.500-4.500 9.500 4.500-9.500 4.500zM6.500 11.500v5c3 2.500 8 2.500 11 0v-5M21.500 9.500V15"/>',
  briefcase: '<rect x="3.500" y="7.500" width="17" height="12" rx="2"/><path d="M8.500 7.500v-3h7v3M3.500 12.500h17"/>', columns: '<path d="M4 4.500h4.500v15H4zM10 4.500h4.500V14H10zM16 4.500h4.500V11H16z"/>',
  megaphone: '<path d="M4 9.500v5h3.500L18 19V5L7.500 9.500zM8 14.500 9.500 20H12l-1.300-4.300"/>', layout: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M3.500 9h17M9.500 9v10.500"/>',
  cart: '<path d="M3 4.500h2.500L8 15.500h10l2-8H6.200"/><circle cx="9" cy="19" r="1.300"/><circle cx="17" cy="19" r="1.300"/>', bolt: '<path d="M13 3 5 13.500h6L10 21l8.500-11h-6z"/>',
  terminal: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="m7.500 9 3 3-3 3M12.500 15.500h4"/>', server: '<rect x="4" y="4" width="16" height="7" rx="1.500"/><rect x="4" y="13" width="16" height="7" rx="1.500"/><path d="M7.500 7.500h.1M7.500 16.500h.1"/>',
  shield: '<path d="M12 3.500 19.500 6v6c0 4.500-3.500 7.500-7.500 9-4-1.500-7.500-4.500-7.500-9V6z"/>', sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  access: '<circle cx="12" cy="5" r="1.700"/><path d="M4.500 9.500c5 1.300 10 1.300 15 0M12 10.500V14l-3 6.500M12 14l3 6.500"/>'
}

export const icon = (name, size = 20) => raw(`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] ?? ''}</svg>`)

export const nugget = (size = 28) => raw(`<svg class="nugget" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path fill="#ffd84d" d="M11 3 3 13l9 3z"/><path fill="#ffc21a" d="M11 3l1 13 11-10z"/><path fill="#f0a800" d="m23 6-11 10 17 1z"/><path fill="#d98e00" d="m3 13 5 14 4-11z"/><path fill="#b87400" d="M8 27l13 2-9-13z"/><path fill="#8f5800" d="m12 16 9 13 8-12z"/></svg>`)
