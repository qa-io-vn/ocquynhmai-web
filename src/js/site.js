// The site's only behaviour: the phone menu, the dish search (in the page, nothing is sent) and the lamps of the last
// seven evenings once the shop has given its opening day. No network request, no storage, no tracker.
import { countdown } from './opening.js';

/** A button that shows and hides its panel, says so to screen readers, and gives the focus back on Escape. */
function folding(button, panel, { onOpen, onClose } = {}) {
  const label = button.querySelector('.sr-only');
  const set = (open) => {
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? button.dataset.close : button.dataset.open;
    if (open) onOpen();
    else onClose();
  };
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || button.getAttribute('aria-expanded') !== 'true') return;
    set(false);
    // on a phone the search button sits in the closed menu and cannot take the focus: the menu button does then
    (button.getClientRects().length ? button : menuButton).focus();
  });
  return set;
}

/** Lower case, no accents, đ as d: "Ốc hương" and "oc huong" fold to the same text. */
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

/** Dishes whose name holds every word of the query; names that start with the query come first. */
function findDishes(list, query) {
  const q = fold(query);
  if (!q) return [];
  const starts = (d) => fold(d.vi).startsWith(q) || fold(d.en).startsWith(q);
  const found = list.filter((d) => q.split(' ').every((w) => `${fold(d.vi)} | ${fold(d.en)}`.includes(w)));
  return [...found.filter(starts), ...found.filter((d) => !starts(d))];
}

const el = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids);
  return n;
};

/** One found dish: its drawing, its name (with the Vietnamese name under the English one) and its price. */
function hit(d, english) {
  const img = el('span', 'hinh');
  if (d.a) img.append(Object.assign(new Image(48, 48), { src: d.a, alt: '' }));
  const name = el('span', 'n', english ? d.en : d.vi);
  if (english) {
    const vi = el('small', '', d.vi);
    vi.lang = 'vi';
    name.append(vi);
  }
  const a = el('a', '', img, name);
  if (d.p) a.append(d.u ? el('span', 'gia', d.p, el('small', '', d.u)) : el('span', 'gia', d.p));
  a.href = d.h;
  return el('li', '', a);
}

const nav = document.querySelector('.nav-panel');
const menuButton = document.querySelector('.menu-btn');
// the menu and the search are two panels under the same header: opening one closes the other, so they never lie over each other
let setSearch = () => {};
const setMenu = folding(menuButton, nav, {
  onOpen: () => {
    setSearch(false);
    nav.classList.add('open');
  },
  onClose: () => nav.classList.remove('open'),
});

const panel = document.getElementById('dish-search');
if (panel) {
  const button = document.querySelector('.search-btn');
  const input = panel.querySelector('input');
  const count = panel.querySelector('.count');
  const hits = panel.querySelector('.hits');
  const list = JSON.parse(document.getElementById('dish-index').textContent);
  const english = document.documentElement.lang === 'en';
  setSearch = folding(button, panel, {
    onOpen: () => {
      setMenu(false);
      panel.hidden = false;
      input.focus();
    },
    onClose: () => {
      panel.hidden = true;
    },
  });
  input.addEventListener('input', () => {
    const found = findDishes(list, input.value);
    hits.replaceChildren(...found.map((d) => hit(d, english)));
    if (!fold(input.value)) count.textContent = '';
    else count.textContent = found.length ? `${found.length} ${count.dataset.unit}` : count.dataset.none;
  });
  hits.addEventListener('click', (e) => {
    if (e.target.closest('a')) setSearch(false);
  });
}

for (const box of document.querySelectorAll('[data-opening]')) {
  const { open, lit } = countdown(box.dataset.opening, Date.now());
  box.querySelector('.truoc').hidden = open;
  box.querySelector('.sau').hidden = !open;
  const lamps = box.querySelector('.truoc .bay-den');
  [...lamps.children].forEach((lamp, i) => lamp.classList.toggle('sang', i < lit));
  lamps.setAttribute('aria-label', lit ? lamps.dataset.lit.replace('#', lit) : lamps.dataset.none);
}
