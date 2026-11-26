// Spike (branch spike/scrivania-layout, never merged): which trial layout of the reading surface is on.
//
// `?variante=a|b|c` in the address chooses it (`?variante=0` is today's layout), `?testo=fitto` tightens the legal
// text's own rhythm. Both stay for the tab (sessionStorage) and are drawn as attributes of <html>, which
// `scrivania.css` keys on: the layouts are CSS over the app's own DOM, plus a few inert `data-spike-*` hooks.
// A small switch in the page's corner changes them without a reload. It is a tool of the trial, not a proposal:
// nothing of it would ship.

import { useSyncExternalStore } from 'react';

const VARIANTS = ['0', 'a', 'b', 'c'] as const;
export type Variant = (typeof VARIANTS)[number];

let current: Variant = '0';
const listeners = new Set<() => void>();

/** The trial layout that is on: for the few components whose structure, not only their CSS, a variant changes. */
export function useVariante(): Variant {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

const NAMES: Record<Variant, string> = { 0: 'Oggi', a: 'A', b: 'B', c: 'C' };
const TITLES: Record<Variant, string> = { 0: 'La disposizione di oggi', a: 'A · Stretta', b: 'B · Accanto', c: 'C · Barra a lato' };
const KEY_VARIANT = 'spike.variante';
const KEY_TEXT = 'spike.testo';

const isVariant = (value: string | null): value is Variant => value !== null && (VARIANTS as readonly string[]).includes(value);

function stored(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // a tab without storage keeps the choice until it reloads
  }
}

function apply(variant: Variant, dense: boolean): void {
  const root = document.documentElement;
  current = variant;
  listeners.forEach((listener) => listener());
  if (variant === '0') {
    delete root.dataset.variante;
    delete root.dataset.stretta;
  } else {
    root.dataset.variante = variant;
    root.dataset.stretta = '';
  }
  if (dense) root.dataset.testo = 'fitto';
  else delete root.dataset.testo;
  // The reader measures itself (the notes' column, the glosses' margin, the sticky heads): let it measure again.
  window.dispatchEvent(new Event('resize'));
}

function drawSwitch(current: () => Variant, dense: () => boolean, choose: (variant: Variant) => void, setDense: (on: boolean) => void): void {
  const box = document.createElement('div');
  box.setAttribute('data-spike-switch', '');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Prova di layout della scrivania');
  box.style.cssText = [
    'position:fixed', 'z-index:2147483000', 'display:flex', 'align-items:center', 'gap:2px',
    'padding:3px', 'border-radius:8px', 'opacity:.92', 'background:#1c1917', 'color:#fafaf9', 'font:500 12px/1 ui-sans-serif,system-ui,sans-serif',
    'box-shadow:0 2px 10px rgba(0,0,0,.25)',
  ].join(';');
  const label = document.createElement('span');
  label.textContent = 'Prova';
  label.style.cssText = 'padding:0 6px 0 5px;opacity:.65';
  box.appendChild(label);

  const buttons = new Map<Variant, HTMLButtonElement>();
  const paint = () => {
    for (const [variant, button] of buttons) {
      const on = variant === current();
      button.setAttribute('aria-pressed', String(on));
      button.style.background = on ? '#fafaf9' : 'transparent';
      button.style.color = on ? '#1c1917' : '#fafaf9';
    }
    text.setAttribute('aria-pressed', String(dense()));
    text.style.background = dense() ? '#fde68a' : 'transparent';
    text.style.color = dense() ? '#1c1917' : '#fafaf9';
  };
  for (const variant of VARIANTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = NAMES[variant];
    button.title = TITLES[variant];
    button.style.cssText = 'height:26px;padding:0 8px;border:0;border-radius:5px;cursor:pointer;font:inherit';
    button.addEventListener('click', () => {
      choose(variant);
      paint();
    });
    buttons.set(variant, button);
    box.appendChild(button);
  }
  const text = document.createElement('button');
  text.type = 'button';
  text.textContent = 'Fitto';
  text.title = 'Stringe l’interlinea e lo spazio tra i commi (solo CSS: il testo non cambia)';
  text.style.cssText = 'height:26px;margin-left:6px;padding:0 8px;border:1px solid rgba(250,250,249,.35);border-radius:5px;cursor:pointer;font:inherit';
  text.addEventListener('click', () => {
    setDense(!dense());
    paint();
  });
  box.appendChild(text);
  paint();
  // In the top bar's free stretch on a wide screen (it covers no command there); in a corner on a narrow one.
  const place = () => {
    const wide = window.innerWidth >= 1400;
    box.style.top = wide ? '11px' : 'auto';
    box.style.left = wide ? '420px' : 'auto';
    box.style.bottom = wide ? 'auto' : '8px';
    box.style.right = wide ? 'auto' : '8px';
  };
  place();
  window.addEventListener('resize', place);
  document.body.appendChild(box);
}

export function startScrivaniaSpike(): void {
  const params = new URLSearchParams(window.location.search);
  const asked = params.get('variante');
  const askedText = params.get('testo');
  let variant: Variant = isVariant(asked) ? asked : isVariant(stored(KEY_VARIANT)) ? (stored(KEY_VARIANT) as Variant) : 'b'; // ramo banco: la B è il default
  let dense = askedText !== null ? askedText === 'fitto' : stored(KEY_TEXT) === 'fitto';
  store(KEY_VARIANT, variant);
  store(KEY_TEXT, dense ? 'fitto' : 'normale');
  apply(variant, dense);

  const draw = () => drawSwitch(
    () => variant,
    () => dense,
    (next) => {
      variant = next;
      store(KEY_VARIANT, next);
      apply(variant, dense);
    },
    (on) => {
      dense = on;
      store(KEY_TEXT, on ? 'fitto' : 'normale');
      apply(variant, dense);
    },
  );
  if (document.body) draw();
  else document.addEventListener('DOMContentLoaded', draw, { once: true });
}

// Ramo «banco» (Luca 26-11: «non posso rimuovere la giurisprudenza … devo chiudere tutto il tavolo»): the B panel can be
// closed and opened again; the choice holds for every text read in this tab until it reloads. In memory only.
let panelClosed = false;
const panelListeners = new Set<() => void>();
export function usePanelClosed(): [boolean, (closed: boolean) => void] {
  const closed = useSyncExternalStore(
    (listener) => {
      panelListeners.add(listener);
      return () => panelListeners.delete(listener);
    },
    () => panelClosed,
  );
  const set = (next: boolean) => {
    panelClosed = next;
    panelListeners.forEach((listener) => listener());
    window.dispatchEvent(new Event('resize'));
  };
  return [closed, set];
}
