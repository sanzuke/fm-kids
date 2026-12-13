// Visual styles for the match page. The choice is stored per device (localStorage)
// and can be changed live from the match controls — no restart needed.
export type MatchStyle = 'klasik' | 'realistik' | 'chibi' | 'papan';

export const MATCH_STYLES: MatchStyle[] = ['klasik', 'realistik', 'chibi', 'papan'];

const KEY = 'kfm-match-style';
export const STYLE_EVENT = 'kfm-match-style';

export function getMatchStyle(): MatchStyle {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'klasik' || v === 'realistik' || v === 'chibi' || v === 'papan') return v;
  } catch { /* private mode */ }
  return 'klasik';
}

export function setMatchStyle(s: MatchStyle) {
  try { localStorage.setItem(KEY, s); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(STYLE_EVENT, { detail: s }));
}
