/**
 * SSR smoke check: render the Schedule (with the new ⚔️ Challenge a Friend card) and the
 * Trophy Room (with the legends card) to HTML so render crashes are caught without a browser.
 * Run: npx tsx scripts/ui-render-check.tsx
 */
// @ts-expect-error a tiny in-memory localStorage so the zustand store works under Node
globalThis.localStorage = (() => {
  let data: Record<string, string> = {};
  return {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => { data[k] = String(v); },
    removeItem: (k: string) => { delete data[k]; },
    clear: () => { data = {}; },
  };
})();
// @ts-expect-error match APIs referenced by ui code under Node
globalThis.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} });

import { renderToString } from 'react-dom/server';
import { useStore } from '../src/store';
import { Schedule } from '../src/ui/Competition';
import { Dashboard } from '../src/ui/Dashboard';
import { Menu } from '../src/ui/Intro';
import { Squad } from '../src/ui/Squad';
import { Trophies } from '../src/ui/Management';
import { ensureExtras } from '../src/game/world';

useStore.getState().start({ manager: 'SSR', name: 'Render FC', icon: 1, color: '#204090', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#204090', stadium: 0 });
const g = useStore.getState().g!;
ensureExtras(g);
// one legend so the Trophy Room list is not empty
g.legends = [{ name: 'Kiko Bintang', pos: 'GK', seasons: 3, apps: 40, goals: 0, assists: 1, peak: 62, season: 1 }];

const dash = renderToString(<Dashboard />);
if (!dash.includes('⚔️')) throw new Error('FAIL: challenge tile missing from Dashboard');
if (!dash.includes('Pergi ke…') && !dash.includes('Go to…')) throw new Error('FAIL: go-to card missing');

const menu = renderToString(<Menu />);
if (!/Mode Tantangan|Challenge mode/.test(menu)) throw new Error('FAIL: challenge-mode button missing from Menu');

// Note: under SSR, useStore() reads the store's INITIAL state (zustand's getInitialState),
// so components that read params (PlayerProfile) show their fallback here — the real
// browser is fine. The squad list reads g through useG() and works, so it is what we check.
useStore.setState({ params: {} });
const squad = renderToString(<Squad />);
if (!/[😀🙂😐🙁😠]/.test(squad)) throw new Error('FAIL: mood faces missing from the squad list');

const sched = renderToString(<Schedule />);
if (!/Tantang Teman|Challenge a Friend/.test(sched)) throw new Error('FAIL: challenge card missing from Schedule');
if (!/Masuk lewat Menu|Sign in from the Menu/.test(sched)) throw new Error('FAIL: signed-out fallback message missing');

const troph = renderToString(<Trophies />);
if (!/Legenda klub|Club legends/.test(troph)) throw new Error('FAIL: legends card missing from Trophy Room');
if (!troph.includes('Kiko Bintang')) throw new Error('FAIL: legend row missing');
if (!/Kartu pemain|Player cards/.test(troph)) throw new Error('FAIL: player cards card missing');

console.log('Schedule HTML bytes:', sched.length, '| Trophy HTML bytes:', troph.length);
console.log('UI RENDER ALL OK');
