'use strict';

/* ==========================================================================
   WznB – Feuerwehr Edition
   Local-only data, no network, no tracking.
   ========================================================================== */

const KEY = 'wznb-local-v1';
const $ = s => document.querySelector(s);
const uid = () => crypto.randomUUID();

const fresh = () => ({ people: [], donations: [], rounds: [], draws: [] });
const valid = o => o && typeof o === 'object'
  && ['people', 'donations', 'rounds', 'draws'].every(k => Array.isArray(o[k]));

let data = (() => {
  try { const d = JSON.parse(localStorage.getItem(KEY)); return valid(d) ? d : fresh(); }
  catch { return fresh(); }
})();

let page = 'home';
let tab = 'pending';
let roundTab = 'overview';
let statTab = 'rounds';
let selected = new Set();
let winner = '';
let spinning = false;
let rotation = 0;
let drawPicker = false;
let openMenu = null;

/* Kept outside `data` so it never interferes with backup validation. */
const FAIR_KEY = 'wznb-fairness';
let fairness = localStorage.getItem(FAIR_KEY) === '1';

/* ------------------------------------------------------------- utilities */

const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch { toast('Speicherfehler! Bitte Backup erstellen.'); return false; }
};

const nameOf = id => data.people.find(p => p.id === id)?.name || 'Ehemaliger Kamerad';

const today = () => new Date().toLocaleDateString('en-CA');

const dateLong = d => d
  ? new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
  : 'Ohne Termin';

const dateShort = iso => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

const dateProbe = d => d
  ? new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })
  : 'ohne Termin';

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------------------------------------------------------------- icons  */

const ICONS = {
  home: '<path d="M3.5 10.4 12 3.5l8.5 6.9V20a1 1 0 0 1-1 1h-4.6v-6.2H9.1V21H4.5a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.2 19.6a5.8 5.8 0 0 1 11.6 0"/><path d="M16.4 5.6a3 3 0 0 1 0 5.8"/><path d="M17.6 19.6a5.7 5.7 0 0 0-1.5-3.9"/>',
  chart: '<path d="M4.5 20.5V11M10 20.5V4.2M15.5 20.5v-6.2M3 20.5h18"/>',
  more: '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  crate: '<rect x="2.8" y="9.2" width="18.4" height="11.4" rx="1.8"/><path d="M2.8 14.9h18.4M9.1 9.2v11.4M14.9 9.2v11.4"/><path d="M6.2 9.2V5.6a1 1 0 0 1 1-1h1.4a1 1 0 0 1 1 1v3.6M14.4 9.2V5.6a1 1 0 0 1 1-1h1.4a1 1 0 0 1 1 1v3.6"/>',
  keg: '<path d="M7.2 3.4h9.6M7.2 20.6h9.6"/><path d="M7.6 3.4C6 5.8 5.2 8.5 5.2 12s.8 6.2 2.4 8.6"/><path d="M16.4 3.4C18 5.8 18.8 8.5 18.8 12s-.8 6.2-2.4 8.6"/><path d="M4.8 8.8h14.4M4.8 15.2h14.4"/>',
  bottle: '<path d="M9.9 2.6h4.2v2.1c0 1.3 1.9 2.3 1.9 4.5v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-10c0-2.2 1.9-3.2 1.9-4.5z"/><path d="M8 12.4h8"/>',
  dice: '<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="3.6"/><circle cx="8.3" cy="8.3" r="1.35" fill="currentColor" stroke="none"/><circle cx="15.7" cy="8.3" r="1.35" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/><circle cx="8.3" cy="15.7" r="1.35" fill="currentColor" stroke="none"/><circle cx="15.7" cy="15.7" r="1.35" fill="currentColor" stroke="none"/>',
  mug: '<path d="M4.6 6.2h11v12.1a1.8 1.8 0 0 1-1.8 1.8H6.4a1.8 1.8 0 0 1-1.8-1.8z"/><path d="M15.6 8.6h2a2.6 2.6 0 0 1 0 5.2h-2"/><path d="M8 9.6v6.6M12.2 9.6v6.6"/><path d="M4.6 6.2c.6-1.8 2.2-2.6 5.5-2.6s4.9.8 5.5 2.6"/>',
  mugs: '<path d="M2.3 9.1h7.4v9.3a1.6 1.6 0 0 1-1.6 1.6H3.9a1.6 1.6 0 0 1-1.6-1.6z"/><path d="M9.7 11h.7a1.9 1.9 0 0 1 0 3.8h-.7"/><path d="M2.3 9.1c.4-1.4 1.6-2 3.7-2s3.3.6 3.7 2"/><path d="M13.5 5.9h7.4v9.3a1.6 1.6 0 0 1-1.6 1.6h-4.2a1.6 1.6 0 0 1-1.6-1.6z"/><path d="M20.9 7.8h.6a1.9 1.9 0 0 1 0 3.8h-.6"/><path d="M13.5 5.9c.4-1.4 1.6-2 3.7-2s3.3.6 3.7 2"/>',
  gift: '<rect x="3.3" y="8.5" width="17.4" height="4.3" rx="1"/><path d="M4.9 12.8v6.5a1.6 1.6 0 0 0 1.6 1.6h11a1.6 1.6 0 0 0 1.6-1.6v-6.5"/><path d="M12 8.5v12.4"/><path d="M12 8.5S10.5 3.1 8.1 3.1a2.4 2.4 0 1 0 0 5.4zM12 8.5s1.5-5.4 3.9-5.4a2.4 2.4 0 1 1 0 5.4z"/>',
  chevron: '<path d="m9.3 5.2 6.8 6.8-6.8 6.8"/>',
  chevronDown: '<path d="m5.2 9.3 6.8 6.8 6.8-6.8"/>',
  back: '<path d="M19.2 12H5.2"/><path d="m11.2 18.4-6.4-6.4 6.4-6.4"/>',
  plus: '<path d="M12 4.8v14.4M4.8 12h14.4"/>',
  minus: '<path d="M4.8 12h14.4"/>',
  x: '<path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6"/>',
  check: '<path d="m4.8 12.6 5 5 9.4-10.6"/>',
  undo: '<path d="M4.2 9.6h10.2a5.4 5.4 0 1 1 0 10.8H7.8"/><path d="M8 5.2 3.6 9.6 8 14"/>',
  trash: '<path d="M3.8 6.2h16.4"/><path d="M8.6 6.2V4.4a1.4 1.4 0 0 1 1.4-1.4h4a1.4 1.4 0 0 1 1.4 1.4v1.8"/><path d="M6.2 6.2 7 20.1a1.6 1.6 0 0 0 1.6 1.5h6.8a1.6 1.6 0 0 0 1.6-1.5l.8-13.9"/><path d="M10.2 10.2v7.2M13.8 10.2v7.2"/>',
  download: '<path d="M12 3.6v11.8"/><path d="m7.3 10.8 4.7 4.7 4.7-4.7"/><path d="M4.2 19.8h15.6"/>',
  upload: '<path d="M12 20.4V8.6"/><path d="m7.3 13.2 4.7-4.7 4.7 4.7"/><path d="M4.2 4.2h15.6"/>',
  calendar: '<rect x="3.4" y="5" width="17.2" height="15.8" rx="2.4"/><path d="M3.4 9.9h17.2M8.2 3.2v3.6M15.8 3.2v3.6"/>',
  rotate: '<path d="M20.4 12a8.4 8.4 0 1 1-2.5-6"/><path d="M20.8 3.8v5.1h-5.1"/>',
  scales: '<path d="M12 4.2v16.4M7.4 20.6h9.2"/><path d="M4.6 7.2 12 5.8l7.4 1.4"/><path d="M4.6 7.2 1.8 14.4h5.6zM19.4 7.2l-2.8 7.2h5.6z"/><path d="M1.8 14.4a2.8 2.8 0 0 0 5.6 0M16.6 14.4a2.8 2.8 0 0 0 5.6 0"/>',
  drop: '<path d="M12 3.4c3.4 4 6.1 7.2 6.1 10.4a6.1 6.1 0 1 1-12.2 0c0-3.2 2.7-6.4 6.1-10.4z"/>',
  chevronRight: '<path d="m9.3 5.2 6.8 6.8-6.8 6.8"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8h0a1.7 1.7 0 0 1 1.7 1.7v.4a1.5 1.5 0 0 0 2.6 1l.3-.3a1.7 1.7 0 1 1 2.4 2.4l-.3.3a1.5 1.5 0 0 0 1 2.6h.4a1.7 1.7 0 1 1 0 3.4h-.4a1.5 1.5 0 0 0-1 2.6l.3.3a1.7 1.7 0 1 1-2.4 2.4l-.3-.3a1.5 1.5 0 0 0-2.6 1v.4a1.7 1.7 0 1 1-3.4 0v-.4a1.5 1.5 0 0 0-2.6-1l-.3.3a1.7 1.7 0 1 1-2.4-2.4l.3-.3a1.5 1.5 0 0 0-1-2.6h-.4a1.7 1.7 0 1 1 0-3.4h.4a1.5 1.5 0 0 0 1-2.6l-.3-.3a1.7 1.7 0 1 1 2.4-2.4l.3.3a1.5 1.5 0 0 0 2.6-1v-.4A1.7 1.7 0 0 1 12 2.8z"/>',
  helmet: '<path d="M3.6 16.8c0-4.9 3.7-8.8 8.4-8.8s8.4 3.9 8.4 8.8"/><rect x="1.9" y="16.8" width="20.2" height="3.1" rx="1.55"/><path d="M8.9 8.9C9.5 6.2 10.5 4.4 12 4.4s2.5 1.8 3.1 4.5"/>',
  shield: '<path d="M12 2.7 4.5 5.9V12c0 4.5 3.1 8.2 7.5 9.4 4.4-1.2 7.5-4.9 7.5-9.4V5.9z"/><path d="M12 7.6v8.2M8.3 11.7h7.4"/>',
  lock: '<rect x="4.6" y="10.4" width="14.8" height="10.2" rx="2.4"/><path d="M8.2 10.4V7.6a3.8 3.8 0 0 1 7.6 0v2.8"/>',
  target: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  wifiOff: '<path d="M3 3.4 20.8 21"/><path d="M9.1 15.4a4.2 4.2 0 0 1 5.3-.3"/><path d="M5.8 11.9a9.2 9.2 0 0 1 3.1-2"/><path d="M18.4 11.9a9.2 9.2 0 0 0-5.7-2.3"/><path d="M2.6 8.4A14 14 0 0 1 7.4 5.6"/><path d="M21.6 8.4a14 14 0 0 0-4.3-2.6"/><circle cx="12" cy="18.8" r="1.2" fill="currentColor" stroke="none"/>',
  list: '<path d="M8.6 6.4h11.8M8.6 12h11.8M8.6 17.6h11.8"/><circle cx="4.4" cy="6.4" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.4" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.4" cy="17.6" r="1.2" fill="currentColor" stroke="none"/>',
  drag: '<path d="M4.6 9h14.8M4.6 15h14.8"/>',
  dotsV: '<circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11.2v5.4"/><circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none"/>'
};

const icon = (n, cls = '') => `<svg class="svg-ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* Full-colour illustrations for the home menu, mirroring the comic artwork. */
const ART = {
  crate: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <linearGradient id="aCrateA" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ff6652"/><stop offset=".42" stop-color="#e01f1b"/><stop offset="1" stop-color="#830d0b"/>
      </linearGradient>
      <linearGradient id="aCrateB" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffe3a0"/><stop offset="1" stop-color="#b9771d"/>
      </linearGradient>
    </defs>
    <g fill="url(#aCrateB)">
      <rect x="13" y="10" width="7.6" height="12" rx="2.6"/>
      <rect x="28.2" y="7" width="7.6" height="15" rx="2.6"/>
      <rect x="43.4" y="10" width="7.6" height="12" rx="2.6"/>
    </g>
    <g fill="#2f1a06">
      <rect x="12.2" y="8.4" width="9.2" height="4" rx="1.6"/>
      <rect x="27.4" y="5.4" width="9.2" height="4" rx="1.6"/>
      <rect x="42.6" y="8.4" width="9.2" height="4" rx="1.6"/>
    </g>
    <rect x="5" y="20" width="54" height="34" rx="5.5" fill="url(#aCrateA)" stroke="#5c0907" stroke-width="2.2"/>
    <g stroke="#7e100d" stroke-width="2.8" stroke-linecap="round" opacity=".8" fill="none">
      <path d="M6.5 37h51"/><path d="M23 21.5v31"/><path d="M41 21.5v31"/>
    </g>
    <path d="M9.5 24h45" stroke="#ff9f8d" stroke-width="2.2" stroke-linecap="round" opacity=".5" fill="none"/>
  </svg>`,

  dice: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="aDice" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff7257"/><stop offset=".48" stop-color="#d81f1b"/><stop offset="1" stop-color="#7f0c0a"/>
    </linearGradient></defs>
    <g transform="rotate(-8 32 32)">
      <rect x="9" y="9" width="46" height="46" rx="11" fill="url(#aDice)" stroke="#5c0907" stroke-width="2.2"/>
      <g fill="#fff4e6">
        <circle cx="21" cy="21" r="4.3"/><circle cx="43" cy="21" r="4.3"/>
        <circle cx="32" cy="32" r="4.3"/>
        <circle cx="21" cy="43" r="4.3"/><circle cx="43" cy="43" r="4.3"/>
      </g>
      <path d="M14.5 19a8 8 0 0 1 5-4.5" stroke="#ffab99" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
    </g>
  </svg>`,

  mugs: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="aMug" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffdc86"/><stop offset=".5" stop-color="#f0a81e"/><stop offset="1" stop-color="#a95f06"/>
    </linearGradient></defs>
    <g transform="rotate(-9 20 38)">
      <path d="M9 26h21.5v22.5a5 5 0 0 1-5 5H14a5 5 0 0 1-5-5z" fill="url(#aMug)" stroke="#5f3303" stroke-width="2.2"/>
      <path d="M9 32H6.6a5.6 5.6 0 0 0 0 11.2H9" fill="none" stroke="#5f3303" stroke-width="3.2"/>
      <ellipse cx="19.8" cy="25.6" rx="11.8" ry="5.8" fill="#fff8ed" stroke="#d9c6a6" stroke-width="1.3"/>
    </g>
    <g transform="rotate(9 44 38)">
      <path d="M33.5 26H55v22.5a5 5 0 0 1-5 5H38.5a5 5 0 0 1-5-5z" fill="url(#aMug)" stroke="#5f3303" stroke-width="2.2"/>
      <path d="M55 32h2.4a5.6 5.6 0 0 1 0 11.2H55" fill="none" stroke="#5f3303" stroke-width="3.2"/>
      <ellipse cx="44.2" cy="25.6" rx="11.8" ry="5.8" fill="#fff8ed" stroke="#d9c6a6" stroke-width="1.3"/>
    </g>
  </svg>`,

  users: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#f0e7dd">
      <circle cx="42" cy="25" r="8" opacity=".55"/>
      <path d="M42 36c7.7 0 14 5.6 14 12.6 0 1.3-1 2.4-2.3 2.4H39v-2.4c0-5-2.2-9.5-5.7-12.6z" opacity=".55"/>
      <circle cx="24" cy="21" r="10.5"/>
      <path d="M24 34c9.4 0 17 6.8 17 15.3 0 1.5-1.2 2.7-2.7 2.7H9.7C8.2 52 7 50.8 7 49.3 7 40.8 14.6 34 24 34z"/>
    </g>
  </svg>`,

  gear: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#f0e7dd">
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(45 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(90 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(135 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(180 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(225 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(270 32 32)"/>
      <rect x="27.5" y="2.5" width="9" height="15" rx="3.6" transform="rotate(315 32 32)"/>
      <path fill-rule="evenodd" d="M32 10.5a21.5 21.5 0 1 0 0 43 21.5 21.5 0 1 0 0-43zM32 23.7a8.3 8.3 0 1 0 0 16.6 8.3 8.3 0 1 0 0-16.6z"/>
    </g>
  </svg>`,

  mug: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="aMugOne" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffdc86"/><stop offset=".5" stop-color="#f0a81e"/><stop offset="1" stop-color="#a95f06"/>
    </linearGradient></defs>
    <path d="M14 24h27v27a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill="url(#aMugOne)" stroke="#5f3303" stroke-width="2.4"/>
    <path d="M41 31h3.5a6.5 6.5 0 0 1 0 13H41" fill="none" stroke="#5f3303" stroke-width="3.4"/>
    <path d="M21 31v18M28 31v18M35 31v18" stroke="#ffeab5" stroke-width="2" stroke-linecap="round" opacity=".55" fill="none"/>
    <ellipse cx="27.5" cy="23" rx="14.5" ry="7" fill="#fff8ed" stroke="#d9c6a6" stroke-width="1.4"/>
    <circle cx="18" cy="18.5" r="4.6" fill="#fff8ed"/>
    <circle cx="36" cy="17.5" r="5.4" fill="#fff8ed"/>
    <circle cx="27" cy="15.5" r="5" fill="#fff8ed"/>
  </svg>`,

  tap: `<svg class="art-ico" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="aTap" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff3d2"/><stop offset=".5" stop-color="#edb83f"/><stop offset="1" stop-color="#9a6505"/>
    </linearGradient></defs>
    <g stroke="#4d3203" stroke-width="3" stroke-linejoin="round" fill="url(#aTap)">
      <rect x="21" y="5" width="22" height="8" rx="4"/>
      <rect x="27.5" y="11" width="9" height="13" rx="3.5"/>
      <rect x="3.5" y="21" width="43" height="14" rx="7"/>
      <rect x="32.5" y="31" width="14" height="19" rx="5.5"/>
    </g>
    <circle cx="39.5" cy="57" r="5" fill="#fff3d2"/>
  </svg>`
};

const KIND_ICON = { 'Kiste Bier': 'crate', 'Fass Bier': 'keg', 'Alkoholfreie Getränke': 'bottle', 'Sonstiges': 'gift' };
const KIND_SHORT = { 'Kiste Bier': 'Kiste', 'Fass Bier': 'Fass', 'Alkoholfreie Getränke': 'Alkoholfrei', 'Sonstiges': 'Sonstiges' };
const kindIcon = k => KIND_ICON[k] || 'gift';
const kindShort = k => KIND_SHORT[k] || String(k || '').split(' ')[0];

/* --------------------------------------------------------------- avatars */

const AVATARS = ['art/kamerad.webp', 'art/kamerad-1.webp', 'art/kamerad-2.webp', 'art/kamerad-3.webp'];
const avatarSrc = id => AVATARS[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATARS.length];
const avatar = (id, size = '') => `<span class="avatar ${size}" style="background-image:url('${avatarSrc(id)}')" aria-hidden="true"></span>`;

/* ------------------------------------------------------------- fragments */

const options = (sel = '') => data.people
  .map(p => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(p.name)}</option>`).join('');

const emptyBox = (big, text) => `<div class="empty"><span class="big">${big}</span>${text}</div>`;

const menuCard = (target, art, title, sub) => `
  <button type="button" class="menu-card" data-page="${target}">
    <span class="thumb">${ART[art]}</span>
    <span class="txt"><strong>${title}</strong><small>${sub}</small></span>
    ${icon('chevron', 'chev')}
  </button>`;

const segmented = (action, items) => `
  <div class="segmented" role="tablist">
    ${items.map(it => `<button type="button" role="tab" aria-selected="${it.on}" class="${it.on ? 'active' : ''}" data-action="${action}:${it.id}">${it.ico ? icon(it.ico) : ''}${it.label}${it.count === undefined ? '' : `<span class="count">${it.count}</span>`}</button>`).join('')}
  </div>`;

const field = (cap, inner) => `<label class="field"><span class="cap">${cap}</span>${inner}</label>`;

/* Native select popups are drawn by the OS and stay unreadable on dark UI,
   so comrade pickers are built from real elements instead. */
const personField = (name, cap) => `
  <div class="field pick">
    <span class="cap">${cap}</span>
    <button type="button" class="control picker-btn" data-action="openpick">
      <span class="pick-ph">${icon('users')}</span>
      <span class="grow pick-label">Kamerad wählen</span>
      ${icon('chevronDown', 'chev')}
    </button>
    <input type="hidden" name="${name}" value="">
    <div class="pick-list">
      ${data.people.length ? data.people.map(p => `
        <button type="button" class="pick-item" data-action="pick:${esc(p.id)}">
          ${avatar(p.id, 'sm')}<span class="grow">${esc(p.name)}</span>
          <span class="tick">${icon('check')}</span>
        </button>`).join('')
    : '<p class="muted" style="padding:12px 14px">Noch keine Kameraden angelegt.</p>'}
    </div>
  </div>`;

const selectControl = (name, inner, required = true) => `
  <span class="control">${icon('users')}
    <select name="${name}"${required ? ' required' : ''}>${inner}</select>
    ${icon('chevronDown', 'chev')}
  </span>`;

/* ================================================================= PAGES  */

const PAGES = {
  home: { nav: 'home', flush: true },
  donations: { nav: 'home', bare: true, back: 'home' },
  'donation-form': { title: 'Neue Spende', back: 'donations', centered: true },
  draw: { nav: 'home', title: 'Zufallsgenerator', sub: 'Wer zahlt das nächste Bier?', back: 'home', centered: true, trail: () => `<span class="tb-pill">${icon('users')}${drawIds().length}</span>` },
  result: { title: 'Ergebnis', back: 'draw', centered: true },
  rounds: { nav: 'home', icon: 'mug', title: 'Bier-Runden-Zähler', sub: 'Wer hat schon eine Runde spendiert?', back: 'home' },
  'round-form': { title: 'Neue Runde', back: 'rounds', centered: true },
  people: { nav: 'people', icon: 'users', title: 'Kameraden', sub: 'Liste der Feuerwehrkameraden', back: 'home' },
  stats: { nav: 'stats', icon: 'chart', title: 'Statistik', sub: 'Wer liegt vorn?', back: 'home' },
  settings: { nav: 'settings', icon: 'gear', title: 'Einstellungen', sub: 'App & Daten verwalten', back: 'home' }
};

const NAV = [
  { id: 'home', page: 'home', icon: 'home', label: 'Start' },
  { id: 'people', page: 'people', icon: 'users', label: 'Kameraden' },
  { id: 'stats', page: 'stats', icon: 'chart', label: 'Statistik' },
  { id: 'settings', page: 'settings', icon: 'more', label: 'Mehr' }
];

/* ------------------------------------------------------------------ HOME */

function home() {
  return `
  <section class="hero">
    <img src="art/helmet-beer.webp" alt="WznB – Wer zahlt das nächste Bier? Comic-Feuerwehrmann mit Bierkrug">
    <div class="hero-badge">
      <span class="pill">${icon('wifiOff')}Offline auf diesem Gerät</span>
      <small>Keine Internetverbindung erforderlich</small>
    </div>
  </section>
  <div class="home-body">
    <div class="stack">
      ${menuCard('donations', 'crate', 'Bierspenden', 'Wer spendiert wann?')}
      ${menuCard('draw', 'dice', 'Zufallsgenerator', 'Wer zahlt das nächste Bier?')}
      ${menuCard('rounds', 'mugs', 'Bier-Runden-Zähler', 'Wer war schon dran?')}
    </div>
    <div class="duo">
      ${menuCard('people', 'users', 'Kameradenliste', 'Unsere Truppe')}
      ${menuCard('settings', 'gear', 'Einstellungen', 'App anpassen')}
    </div>
  </div>`;
}

/* ------------------------------------------------------------- DONATIONS */

const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999')
  || (a.created || '').localeCompare(b.created || '');

const STATE_PILL = {
  pending: i => i === 0 ? { cls: 'gold', txt: '👑 Als Nächstes dran' }
    : i === 1 ? { cls: '', txt: 'Danach' } : { cls: '', txt: 'Eingetragen' },
  overdue: () => ({ cls: 'warn', txt: 'Termin vorbei' }),
  done: () => ({ cls: 'ok', txt: '✓ Erledigt' })
};

function donationRow(d, rank, i) {
  const pill = STATE_PILL[tab](i);
  const isNext = tab === 'pending' && i === 0;
  return `
  <article class="don-row${isNext ? ' is-next' : ''}">
    <span class="rank">${rank}</span>
    ${avatar(d.personId, 'sm')}
    <div class="who">
      <div class="nm">${esc(nameOf(d.personId))}</div>
      <div class="occ">${esc(d.occasion)}</div>
      ${d.note ? `<div class="quote">„${esc(d.note)}“</div>` : ''}
    </div>
    <div class="meta">
      <span class="kind-pill${d.kind === 'Fass Bier' ? ' gold' : ''}">${icon(kindIcon(d.kind))}${esc(kindShort(d.kind))}</span>
      <span class="probe">Nächste Probe:</span>
      <span class="date">${icon('calendar')}${esc(dateProbe(d.date))}</span>
      <span class="state ${pill.cls}">${pill.txt}</span>
    </div>
    <button type="button" class="dots" data-action="menu:${esc(d.id)}" aria-label="Aktionen für ${esc(nameOf(d.personId))}">${icon('dotsV')}</button>
    ${openMenu === d.id ? `
      <div class="row-menu">
        <button type="button" data-action="toggle:${esc(d.id)}">${icon(d.done ? 'undo' : 'check')}${d.done ? 'Wieder öffnen' : 'Als erledigt markieren'}</button>
        <button type="button" class="danger" data-action="del-donation:${esc(d.id)}">${icon('trash')}Löschen</button>
      </div>` : ''}
  </article>`;
}

function donations() {
  const now = today();
  const open = data.donations.filter(d => !d.done);
  const pending = open.filter(d => (d.date || '9999') >= now).sort(byDate);
  const overdue = open.filter(d => (d.date || '9999') < now).sort(byDate);
  const done = data.donations.filter(d => d.done)
    .sort((a, b) => (b.created || '').localeCompare(a.created || ''));

  const list = tab === 'pending' ? pending : tab === 'overdue' ? overdue : done;
  const next = pending[0];

  return `
  <div class="page-banner">
    <img src="art/helmet-beer.webp" alt="">
    <button type="button" class="banner-back" data-action="back" aria-label="Zurück">${icon('back')}</button>
    <div class="banner-txt">
      <h1>Bierspenden</h1>
      <p>Getränkewart behält den Überblick!</p>
    </div>
  </div>

  ${segmented('tab', [
    { id: 'pending', label: 'Anstehend', ico: 'mug', count: pending.length, on: tab === 'pending' },
    { id: 'overdue', label: 'Eingetragen', ico: 'calendar', count: overdue.length, on: tab === 'overdue' },
    { id: 'done', label: 'Erledigt', ico: 'check', count: done.length, on: tab === 'done' }
  ])}

  ${tab === 'pending' && next ? `
  <div class="notice">
    ${avatar(next.personId, 'sm')}
    <div class="grow">
      <strong>Getränkewart behält den Überblick!</strong>
      <small>Hier werden alle angemeldeten Bierspenden für die nächsten Proben und Veranstaltungen angezeigt.</small>
    </div>
    <button type="button" class="info-btn" data-action="info" aria-label="Erklärung">${icon('info')}</button>
  </div>` : ''}

  <div class="stack">
    ${list.length
      ? list.map((d, i) => donationRow(d, tab === 'done' ? '✓' : i + 1, i)).join('')
      : emptyBox('🍻', tab === 'pending' ? 'Noch keine Spende angemeldet.<br>Trag die erste ein!'
        : tab === 'overdue' ? 'Keine Spende mit verstrichenem Termin.' : 'Noch keine erledigten Spenden.')}
  </div>

  <button type="button" class="btn btn-primary" style="margin-top:16px" data-action="new-donation">
    <span class="btn-plus">${icon('plus')}</span>Spende eintragen
  </button>`;
}

const KINDS = [
  { v: 'Kiste Bier', ic: 'crate', label: 'Kiste Bier' },
  { v: 'Fass Bier', ic: 'keg', label: 'Fass Bier' },
  { v: 'Alkoholfreie Getränke', ic: 'bottle', label: 'Alkoholfrei' }
];

function donationForm() {
  const none = !data.people.length;
  return `
  <form id="donationForm">
    ${personField('personId', 'Wer spendet?')}

    <div class="field">
      <span class="cap">Was wird gespendet?</span>
      <div class="choice-grid">
        ${KINDS.map((k, i) => `
        <button type="button" class="choice${i === 0 ? ' active' : ''}" data-kind="${esc(k.v)}" aria-pressed="${i === 0}">
          ${icon(k.ic)}<span>${k.label}</span>
        </button>`).join('')}
      </div>
      <input type="hidden" name="kind" id="kindInput" value="Kiste Bier">
    </div>

    ${field('Anlass', `<span class="control">${icon('gift')}
      <select name="occasion" required>
        <option>Geburtstag 🎂</option><option>Beförderung 🚒</option><option>Dienstjubiläum 🏅</option>
        <option>Nachwuchs 👶</option><option>Einfach so 🍻</option><option>Sonstiges</option>
      </select>${icon('chevronDown', 'chev')}</span>`)}

    ${field('Termin', `<span class="control">${icon('calendar')}<input name="date" type="date" required></span>`)}

    ${field('Kommentar (optional)', `<textarea class="control" name="note" rows="3" maxlength="300" placeholder="Auf meinen Geburtstag! 🎉"></textarea>`)}

    <button class="btn btn-primary" ${none ? 'disabled' : ''}>${icon('check')}Spende speichern</button>
    ${none ? '<p class="muted" style="margin-top:12px;text-align:center">Bitte zuerst einen Kameraden anlegen.</p>' : ''}
  </form>`;
}

/* ------------------------------------------------------------------ DRAW */

const SEG_RED = '#d8241f';
const SEG_GOLD = '#f3cf7d';

function drawIds() {
  return [...selected].filter(id => data.people.some(p => p.id === id));
}

/* Thirst grows with the days since the last round or draw. */
function thirst() {
  const stamps = [...data.rounds.map(r => r.at), ...data.draws.map(d => d.at)]
    .filter(Boolean).sort();
  const last = stamps[stamps.length - 1];
  if (!last) return { pct: 0, label: 'Noch nichts erfasst' };
  const days = (Date.now() - new Date(last).getTime()) / 86400000;
  const pct = Math.max(0, Math.min(100, Math.round(days / 14 * 100)));
  const label = pct < 25 ? 'Alles im grünen Bereich'
    : pct < 60 ? 'Der Durst steigt …'
      : pct < 90 ? 'Es wird langsam eng!'
        : 'Höchste Zeit für ein Bier!';
  return { pct, label };
}

function wheelMarkup() {
  const ids = drawIds();
  const n = ids.length;
  const seg = 360 / Math.max(n, 1);
  const av = n <= 6 ? 44 : n <= 8 ? 37 : n <= 10 ? 31 : 26;
  const fs = n <= 6 ? 12.5 : n <= 9 ? 11 : 9.5;

  const slices = n
    ? ids.map((id, i) => `${i % 2 ? SEG_GOLD : SEG_RED} ${(i * seg).toFixed(3)}deg ${((i + 1) * seg).toFixed(3)}deg`).join(',')
    : `${SEG_RED} 0deg 180deg,${SEG_GOLD} 180deg 360deg`;

  const items = ids.map((id, i) => {
    const a = (-90 + seg * (i + .5)) * Math.PI / 180;
    const x = 50 + 32 * Math.cos(a);
    const y = 50 + 32 * Math.sin(a);
    return `<span class="seg ${i % 2 ? 'on-gold' : 'on-red'}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;font-size:${fs}px">
      <b>${esc(nameOf(id))}</b>
      <span class="seg-av" style="width:${av}px;height:${av}px;background-image:url('${avatarSrc(id)}')"></span>
    </span>`;
  }).join('');

  return `
  <div class="wheel-stage">
    <div class="wheel-outer">
      <div class="rivets" id="rivets" aria-hidden="true"></div>
      <div class="wheel" id="wheel" style="transform:rotate(${rotation}deg)">
        <div class="slices" style="background:conic-gradient(from 0deg,${slices})"></div>
        <div class="segs">${items}</div>
      </div>
      <div class="hub" aria-hidden="true">${ART.mug}</div>
      <span class="wheel-pin" aria-hidden="true"></span>
    </div>
  </div>`;
}

function draw() {
  const ids = drawIds();
  const t = thirst();

  return `
  <div class="card thirst">
    <span class="thirst-ico">${ART.mug}</span>
    <div class="grow">
      <div class="thirst-head"><strong>Bier-O-Meter</strong><small>${t.label}</small></div>
      <div class="thirst-track"><span class="thirst-fill" style="width:${t.pct}%"></span></div>
    </div>
    <span class="thirst-drop">${icon('drop')}</span>
  </div>

  ${wheelMarkup()}

  <button type="button" class="btn btn-primary btn-tap" data-action="spin">
    <span class="tap-art">${ART.tap}</span>Dreh den Zapfhahn!
  </button>

  <div class="stack" style="margin-top:12px">
    <button type="button" class="set-row" data-action="picker" aria-expanded="${drawPicker}">
      ${icon('users')}<span class="grow">Teilnehmer bearbeiten</span>
      <small class="muted">${ids.length}</small>
      ${icon(drawPicker ? 'chevronDown' : 'chevron', 'chev')}
    </button>

    ${drawPicker ? `
      ${data.people.length ? data.people.map(p => `
        <label class="check-row">
          <input type="checkbox" data-select="${esc(p.id)}" ${selected.has(p.id) ? 'checked' : ''}>
          ${avatar(p.id, 'sm')}<span class="nm">${esc(p.name)}</span>
        </label>`).join('') : '<p class="muted">Zuerst Kameraden anlegen.</p>'}
      ${data.people.length ? `<button type="button" class="btn btn-ghost" data-action="all">${icon('check')}Alle auswählen</button>` : ''}
    ` : ''}

    <button type="button" class="set-row fair" data-action="fairness" aria-pressed="${fairness}">
      ${icon('scales')}
      <span class="grow"><b>Fairness-Modus</b><small>Alle haben irgendwann ihr Bier verdient.</small></span>
      <span class="switch${fairness ? ' on' : ''}"></span>
    </button>
  </div>

  ${data.draws.length ? `
  <div class="label">Letzte Auslosungen</div>
  <div class="stack">
    ${data.draws.slice(0, 5).map(d => `
      <div class="row">${icon('target')}<div class="grow"><div class="nm">${esc(d.name)}</div></div>
        <small class="muted">${esc(dateShort(d.at))}</small></div>`).join('')}
  </div>` : ''}

  <p class="fineprint">Die Auslosung ist freiwillig und verpflichtet niemanden.</p>`;
}

function result() {
  return `
  <div class="result">
    <img src="art/hero-firefighter.webp" alt="Jubelnder Comic-Feuerwehrmann mit Bierkrug">
    <div class="result-sign">
      <div class="caps">Heute zahlt</div>
      <h2>${esc(winner)}</h2>
      <p>… das nächste Bier! Prost, Kamerad! 🍺</p>
    </div>
  </div>
  <div class="stack">
    <button type="button" class="btn btn-primary" data-action="spin">${icon('rotate')}Nochmal auslosen</button>
    <button type="button" class="btn btn-ghost" data-action="goto:rounds">${icon('mug')}Runde eintragen</button>
  </div>`;
}

/* ---------------------------------------------------------------- ROUNDS */

const roundCount = r => Math.max(1, Math.min(99, Number(r.count) || 1));

function roundTotals() {
  const m = new Map(data.people.map(p => [p.id, 0]));
  data.rounds.forEach(r => m.set(r.personId, (m.get(r.personId) || 0) + roundCount(r)));
  return m;
}

function rounds() {
  const totals = roundTotals();
  const total = [...totals.values()].reduce((a, b) => a + b, 0);

  const overview = [...totals.entries()].sort((a, b) => b[1] - a[1] || nameOf(a[0]).localeCompare(nameOf(b[0])));

  return `
  ${segmented('roundtab', [
    { id: 'overview', label: 'Übersicht', count: total, on: roundTab === 'overview' },
    { id: 'history', label: 'Verlauf', count: data.rounds.length, on: roundTab === 'history' }
  ])}
  <div class="stack">
  ${roundTab === 'overview'
      ? (overview.length ? overview.map(([id, n]) => `
      <div class="row">
        ${avatar(id, 'sm')}
        <div class="grow">
          <div class="nm">${esc(nameOf(id))}</div>
          <div class="meter">${Array.from({ length: Math.min(n, 8) }, () => icon('mug')).join('')}${n > 8 ? `<span class="more">+${n - 8}</span>` : ''}${n ? '' : '<span class="more">noch keine Runde</span>'}</div>
        </div>
        <span class="round-count">${n}</span>
        <div class="row-actions">
          <button type="button" class="icon-btn xs" data-action="minusround:${esc(id)}" aria-label="Runde abziehen">${icon('minus')}</button>
          <button type="button" class="icon-btn xs accent" data-action="plusround:${esc(id)}" aria-label="Runde hinzufügen">${icon('plus')}</button>
        </div>
      </div>`).join('') : emptyBox('👨‍🚒', 'Noch keine Kameraden in der Truppe.'))
      : (data.rounds.length ? data.rounds.slice().reverse().map(r => `
      <div class="row">
        ${avatar(r.personId, 'sm')}
        <div class="grow">
          <div class="nm">${esc(nameOf(r.personId))}</div>
          <div class="when">${icon('calendar')}${esc(dateShort(r.at))}${r.note ? ' · ' + esc(r.note) : ''}</div>
        </div>
        <span class="round-count">${roundCount(r)}</span>
        <button type="button" class="icon-btn xs danger" data-action="del-round:${esc(r.id)}" aria-label="Eintrag löschen">${icon('trash')}</button>
      </div>`).join('') : emptyBox('🍺', 'Noch keine Runde erfasst.'))}
  </div>
  <div class="label">Aktion</div>
  <button type="button" class="btn btn-primary" data-action="new-round">
    <span class="btn-plus">${icon('plus')}</span>Runde eintragen
  </button>`;
}

function roundForm() {
  const none = !data.people.length;
  return `
  <form id="roundForm">
    ${personField('personId', 'Wer hat spendiert?')}

    <div class="field">
      <span class="cap">Anzahl Runden</span>
      <div class="control stepper">
        <button type="button" class="step" data-action="count:-1" aria-label="Weniger">${icon('minus')}</button>
        <span class="val" id="countVal">1</span>
        <button type="button" class="step" data-action="count:1" aria-label="Mehr">${icon('plus')}</button>
      </div>
      <input type="hidden" name="count" id="countInput" value="1">
    </div>

    ${field('Datum', `<span class="control">${icon('calendar')}
      <input name="date" type="date" required>
      <button type="button" class="now-btn" data-action="now">Jetzt</button></span>`)}

    ${field('Kommentar (optional)', `<textarea class="control" name="note" rows="3" maxlength="150" placeholder="Nach der Probe 🚒"></textarea>`)}

    <button class="btn btn-primary" ${none ? 'disabled' : ''}>${icon('check')}Runde speichern</button>
    ${none ? '<p class="muted" style="margin-top:12px;text-align:center">Bitte zuerst einen Kameraden anlegen.</p>' : ''}
  </form>`;
}

/* ---------------------------------------------------------------- PEOPLE */

function people() {
  return `
  <div class="stack">
    ${data.people.length ? data.people.map(p => `
      <div class="row">
        <span style="color:var(--txt-3);display:flex">${icon('drag')}</span>
        ${avatar(p.id, 'sm')}
        <div class="grow"><div class="nm">${esc(p.name)}</div></div>
        <button type="button" class="icon-btn xs danger" data-action="del-person:${esc(p.id)}" aria-label="${esc(p.name)} entfernen">${icon('trash')}</button>
      </div>`).join('') : emptyBox('👨‍🚒', 'Noch keine Kameraden eingetragen.')}
  </div>

  <div class="label">Kamerad hinzufügen</div>
  <form id="personForm">
    ${field('Name oder Spitzname', `<span class="control">${icon('users')}
      <input name="name" type="text" maxlength="60" required autocomplete="off" placeholder="z. B. Tobi"></span>`)}
    <button class="btn btn-primary"><span class="btn-plus">${icon('plus')}</span>Kamerad hinzufügen</button>
  </form>`;
}

/* ----------------------------------------------------------------- STATS */

function statValues() {
  if (statTab === 'rounds') return roundTotals();
  const m = new Map(data.people.map(p => [p.id, 0]));
  data.donations.forEach(d => m.set(d.personId, (m.get(d.personId) || 0) + 1));
  data.people.forEach(p => { if (!m.has(p.id)) m.set(p.id, 0); });
  return m;
}

function stats() {
  const entries = [...statValues().entries()]
    .filter(([id]) => data.people.some(p => p.id === id))
    .sort((a, b) => b[1] - a[1] || nameOf(a[0]).localeCompare(nameOf(b[0])));
  const max = Math.max(1, ...entries.map(e => e[1]));
  const [first, second, third] = entries;

  const slot = (entry, cls, crown) => entry ? `
    <div class="slot ${cls}">
      ${crown ? '<span class="crown">👑</span>' : ''}
      ${avatar(entry[0], cls === 'p1' ? '' : 'sm')}
      <div class="pedestal"><b>${esc(nameOf(entry[0]))}</b><i>${entry[1]}</i></div>
    </div>` : `<div class="slot ${cls}"><div class="pedestal"><b>–</b><i>0</i></div></div>`;

  return `
  ${segmented('stattab', [
    { id: 'rounds', label: 'Runden', on: statTab === 'rounds' },
    { id: 'donations', label: 'Spenden', on: statTab === 'donations' }
  ])}
  ${entries.length ? `
  <div class="label">${statTab === 'rounds' ? 'Meiste Runden' : 'Meiste Spenden'}</div>
  <div class="podium">
    ${slot(second, 'p2', false)}
    ${slot(first, 'p1', true)}
    ${slot(third, 'p3', false)}
  </div>
  <div class="label">Gesamtübersicht</div>
  <div class="stack">
    ${entries.map(([id, n]) => `
      <div class="card bar-row">
        ${avatar(id, 'sm')}
        <span class="nm">${esc(nameOf(id))}</span>
        <span class="track"><span class="fill" style="width:${Math.round(n / max * 100)}%"></span></span>
        <span class="val">${n}</span>
      </div>`).join('')}
  </div>` : emptyBox('📊', 'Noch keine Daten vorhanden.')}`;
}

/* -------------------------------------------------------------- SETTINGS */

function settings() {
  return `
  <div class="label">Datenverwaltung</div>
  <div class="stack">
    <button type="button" class="set-row" data-action="export">${icon('download')}<span class="grow">Backup exportieren</span>${icon('chevron', 'chev')}</button>
    <label class="set-row">${icon('upload')}<span class="grow">Backup importieren</span>${icon('chevron', 'chev')}
      <input id="importFile" type="file" accept="application/json,.json"></label>
    <button type="button" class="set-row danger" data-action="wipe">${icon('trash')}<span class="grow">Alle Daten löschen</span></button>
  </div>

  <div class="label">Datenschutz</div>
  <div class="card pad">
    <div class="card-head"><h3>${icon('lock')}100 % lokal</h3></div>
    <p class="muted">Keine Anmeldung, keine zentrale Datenbank. Alle Namen und Termine liegen ausschließlich im Speicher dieses Geräts. Lege regelmäßig ein Backup an – gelöschte Website-Daten lassen sich nicht wiederherstellen.</p>
  </div>

  <div class="label">Informationen</div>
  <div class="card about">
    <b>WznB – Feuerwehr Edition</b>
    <p>Version 1.3 · Offline Edition<br>Wer zahlt das nächste Bier?<br>Für alle Kameraden. Ohne Durst keine Feuerwehr.</p>
    <span class="emblem">${icon('shield')}</span>
  </div>
  <p class="fineprint">Einer für alle. Alle fürs Bier.</p>`;
}

/* ================================================================ ROUTER  */

const VIEWS = { home, donations, 'donation-form': donationForm, draw, result, rounds, 'round-form': roundForm, people, stats, settings };

function renderTopbar(meta) {
  const bar = $('#topbar');
  if (meta.flush || meta.bare) { bar.hidden = true; bar.innerHTML = ''; return; }
  bar.hidden = false;
  bar.className = 'topbar' + (meta.centered ? ' centered' : '');
  const lead = meta.icon
    ? `<span class="tb-icon">${icon(meta.icon)}</span>`
    : `<button type="button" class="tb-back" data-action="back" aria-label="Zurück">${icon('back')}</button>`;
  const trail = meta.trail ? meta.trail()
    : (meta.centered && !meta.icon ? '<span class="tb-spacer"></span>' : '');
  bar.innerHTML = `${lead}<div class="tb-text"><h1>${meta.title}</h1>${meta.sub ? `<p>${meta.sub}</p>` : ''}</div>${trail}`;
}

function renderNav(meta) {
  const nav = $('#nav');
  if (!meta.nav) { nav.innerHTML = ''; return; }
  nav.innerHTML = NAV.map(n => `
    <button type="button" class="${n.id === meta.nav ? 'active' : ''}" data-page="${n.page}"${n.id === meta.nav ? ' aria-current="page"' : ''}>
      ${icon(n.icon)}${n.label}
    </button>`).join('');
}

function placeRivets() {
  const host = $('#rivets');
  if (!host) return;
  host.innerHTML = Array.from({ length: 16 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 16;
    return `<i style="left:${(50 + 47 * Math.cos(a)).toFixed(2)}%;top:${(50 + 47 * Math.sin(a)).toFixed(2)}%"></i>`;
  }).join('');
}

function render() {
  const meta = PAGES[page] || PAGES.home;
  document.body.classList.toggle('has-nav', !!meta.nav);
  document.body.classList.toggle('flush', !!meta.flush);
  renderTopbar(meta);
  renderNav(meta);
  $('#main').innerHTML = VIEWS[page]();
  $('#main').querySelectorAll('input[type=date]').forEach(i => { if (!i.value) i.value = today(); });
  placeRivets();
}

function go(p) {
  if (spinning) return;
  page = p;
  window.scrollTo(0, 0);
  render();
}

/* ================================================================ EVENTS  */

document.addEventListener('click', e => {
  const kindBtn = e.target.closest('[data-kind]');
  if (kindBtn) {
    document.querySelectorAll('.choice').forEach(c => {
      const on = c === kindBtn;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', String(on));
    });
    const input = $('#kindInput');
    if (input) input.value = kindBtn.dataset.kind;
    return;
  }

  const nav = e.target.closest('[data-page]');
  if (nav) { go(nav.dataset.page); return; }

  const el = e.target.closest('[data-action]');
  if (!el || spinning) return;
  const [action, arg] = el.dataset.action.split(':');

  // Any other interaction dismisses an open row menu.
  if (openMenu && action !== 'menu') openMenu = null;

  switch (action) {
    case 'back': go(PAGES[page]?.back || 'home'); break;

    case 'menu': openMenu = openMenu === arg ? null : arg; render(); break;
    case 'info': toast('Die Liste zeigt alle angemeldeten Bierspenden – sortiert nach Termin.'); break;

    case 'openpick': {
      const f = el.closest('.field.pick');
      document.querySelectorAll('.field.pick.open').forEach(o => { if (o !== f) o.classList.remove('open'); });
      f.classList.toggle('open');
      break;
    }
    case 'pick': {
      const f = el.closest('.field.pick');
      f.querySelector('input[type=hidden]').value = arg;
      f.querySelector('.pick-label').textContent = nameOf(arg);
      const lead = f.querySelector('.picker-btn .pick-ph, .picker-btn .avatar');
      if (lead) lead.outerHTML = avatar(arg, 'sm');
      f.querySelectorAll('.pick-item').forEach(b => b.classList.toggle('on', b.dataset.action === `pick:${arg}`));
      f.classList.remove('open');
      break;
    }
    case 'goto': go(arg); break;
    case 'tab': tab = arg; render(); break;
    case 'roundtab': roundTab = arg; render(); break;
    case 'stattab': statTab = arg; render(); break;
    case 'new-donation': go('donation-form'); break;
    case 'new-round': go('round-form'); break;
    case 'picker': drawPicker = !drawPicker; render(); break;
    case 'unpick': selected.delete(arg); render(); break;
    case 'all': selected = new Set(data.people.map(p => p.id)); render(); break;
    case 'fairness':
      fairness = !fairness;
      localStorage.setItem(FAIR_KEY, fairness ? '1' : '0');
      render();
      toast(fairness ? '⚖️ Fairness-Modus an – Wenigtrinker kommen öfter dran.' : 'Fairness-Modus aus – rein zufällig.');
      break;
    case 'spin': spin(); break;

    case 'count': {
      const input = $('#countInput'), out = $('#countVal');
      if (!input) break;
      const v = Math.max(1, Math.min(20, (Number(input.value) || 1) + Number(arg)));
      input.value = String(v);
      if (out) out.textContent = String(v);
      break;
    }
    case 'now': {
      const d = document.querySelector('#roundForm input[name=date]');
      if (d) d.value = today();
      break;
    }

    case 'plusround': {
      if (!data.people.some(p => p.id === arg)) break;
      data.rounds.push({ id: uid(), personId: arg, note: '', count: 1, at: new Date().toISOString() });
      save(); render(); toast('🍺 Runde eingetragen!');
      break;
    }
    case 'minusround': {
      for (let i = data.rounds.length - 1; i >= 0; i--) {
        if (data.rounds[i].personId === arg) {
          if (roundCount(data.rounds[i]) > 1) data.rounds[i].count = roundCount(data.rounds[i]) - 1;
          else data.rounds.splice(i, 1);
          save(); render(); toast('Runde abgezogen');
          break;
        }
      }
      break;
    }

    case 'toggle': {
      const d = data.donations.find(x => x.id === arg);
      if (d) { d.done = !d.done; save(); render(); }
      break;
    }

    case 'del-donation':
    case 'del-round':
    case 'del-person': {
      if (!confirm('Eintrag wirklich entfernen?')) break;
      if (action === 'del-donation') data.donations = data.donations.filter(x => x.id !== arg);
      if (action === 'del-round') data.rounds = data.rounds.filter(x => x.id !== arg);
      if (action === 'del-person') { data.people = data.people.filter(x => x.id !== arg); selected.delete(arg); }
      save(); render();
      break;
    }

    case 'export': {
      const blob = new Blob(
        [JSON.stringify({ format: 'wznb-1', exportedAt: new Date().toISOString(), data }, null, 2)],
        { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wznb-backup-${today()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      break;
    }
    case 'wipe': {
      if (!confirm('Alle Daten unwiderruflich löschen?')) break;
      data = fresh(); selected.clear(); save(); render(); toast('Alle Daten gelöscht');
      break;
    }
  }
});

document.addEventListener('change', async e => {
  if (e.target.matches('[data-select]')) {
    const id = e.target.dataset.select;
    e.target.checked ? selected.add(id) : selected.delete(id);
    render();
    return;
  }

  if (e.target.id === 'importFile') {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2000000) { toast('Backup zu groß (max. 2 MB).'); return; }
    try {
      const o = JSON.parse(await file.text());
      if (o.format !== 'wznb-1' || !valid(o.data)
        || Object.values(o.data).some(v => !Array.isArray(v) || v.length > 10000)
        || o.data.people.some(p => typeof p.name !== 'string' || p.name.length > 60)
        || o.data.donations.some(d => typeof d.note !== 'string' || d.note.length > 300)) {
        throw new Error('Ungültiges Backup');
      }
      if (confirm('Aktuelle Daten durch Backup ersetzen?')) {
        data = o.data; selected.clear(); save(); render(); toast('Backup importiert');
      }
    } catch { toast('Backup ungültig oder beschädigt'); }
    finally { e.target.value = ''; }
  }
});

document.addEventListener('submit', e => {
  const id = e.target.id;
  if (!['personForm', 'donationForm', 'roundForm'].includes(id)) return;
  e.preventDefault();

  const f = new FormData(e.target);
  const v = k => String(f.get(k) || '').trim();
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime());

  if (id === 'personForm') {
    const n = v('name');
    if (n.length < 1 || n.length > 60) { toast('Name: 1–60 Zeichen'); return; }
    data.people.push({ id: uid(), name: n });
    save(); render(); toast('Kamerad hinzugefügt');
    return;
  }

  if (id === 'donationForm') {
    if (!data.people.some(p => p.id === v('personId')) || !isDate(v('date')) || v('note').length > 300) {
      toast('Bitte Eingaben prüfen'); return;
    }
    data.donations.push({
      id: uid(), personId: v('personId'), kind: v('kind').slice(0, 40),
      occasion: v('occasion').slice(0, 40), date: v('date'), note: v('note'),
      done: false, created: new Date().toISOString()
    });
    save(); tab = 'pending'; go('donations'); toast('🎉 Spende angemeldet!');
    return;
  }

  if (id === 'roundForm') {
    const count = Math.max(1, Math.min(20, Number(v('count')) || 1));
    if (!data.people.some(p => p.id === v('personId')) || v('note').length > 150) {
      toast('Bitte Eingaben prüfen'); return;
    }
    const at = isDate(v('date')) ? new Date(`${v('date')}T12:00:00`).toISOString() : new Date().toISOString();
    data.rounds.push({ id: uid(), personId: v('personId'), note: v('note'), count, at });
    save(); go('rounds'); toast('🍺 Runde gespeichert!');
  }
});

/* ------------------------------------------------------------------ SPIN */

/* Fairness mode weights each comrade inversely to the rounds they already paid. */
function pickIndex(ids) {
  const r = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  if (!fairness) return Math.floor(r * ids.length);

  const totals = roundTotals();
  const counts = ids.map(id => totals.get(id) || 0);
  const max = Math.max(...counts);
  const weights = counts.map(c => max - c + 1);
  const sum = weights.reduce((a, b) => a + b, 0);

  let t = r * sum;
  for (let i = 0; i < weights.length; i++) {
    t -= weights[i];
    if (t <= 0) return i;
  }
  return ids.length - 1;
}

function spin() {
  const ids = drawIds();
  if (!ids.length) {
    if (page !== 'draw') go('draw');
    toast('Wähle zuerst mindestens einen Kameraden.');
    return;
  }

  if (page !== 'draw') { go('draw'); }

  const wheel = $('#wheel');
  const index = pickIndex(ids);
  winner = nameOf(ids[index]);

  const seg = 360 / ids.length;
  const base = rotation + 1800;
  const want = -seg * (index + .5);
  rotation = base + (((want - base) % 360) + 360) % 360;

  spinning = true;
  if (wheel) {
    // A freshly rendered wheel has no committed start value, so the transition
    // would be skipped: force a style flush, then turn on the next frame.
    getComputedStyle(wheel).transform;
    requestAnimationFrame(() => { wheel.style.transform = `rotate(${rotation}deg)`; });
  }

  setTimeout(() => {
    data.draws.unshift({ id: uid(), name: winner, at: new Date().toISOString() });
    data.draws = data.draws.slice(0, 100);
    save();
    spinning = false;
    go('result');
  }, 3200);
}

/* ------------------------------------------------------------------ boot */

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => { });
}

render();
