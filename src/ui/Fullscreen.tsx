// Fullscreen for phones, where the browser bars otherwise eat part of the pitch.
// iPhone Safari has no page fullscreen; the caller gets 'unsupported' and says how to
// install the game to the home screen instead, which removes the browser bars too.
import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { t } from '../i18n';

export type FullscreenResult = 'on' | 'off' | 'unsupported';

export const fullscreenSupported = () =>
  typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

/** The game is running from a home screen icon, so there is no browser bar to hide. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** iPhone/iPad Safari: no element fullscreen, but "Add to Home Screen" gives a bare screen. */
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return ios && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

export async function toggleFullscreen(): Promise<FullscreenResult> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return 'off';
    }
    if (!document.documentElement.requestFullscreen) return 'unsupported';
    await document.documentElement.requestFullscreen();
    return 'on';
  } catch {
    return 'unsupported';
  }
}

/** True while the page is in the browser's fullscreen mode. */
export function useFullscreenState(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const update = () => setOn(!!document.fullscreenElement);
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  return on;
}

export function FullscreenIcon({ on, size = 16 }: { on?: boolean; size?: number }) {
  // four corner brackets, pointing out to enter and in to leave
  const d = on
    ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6'
    : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * One button for every place that offers fullscreen. It explains what to do when the browser
 * refuses, so a phone tap never looks broken.
 */export function FullscreenButton({ className, compact }: { className?: string; compact?: boolean }) {
  const on = useFullscreenState();
  const say = useStore((s) => s.say);
  const click = async () => {
    const r = await toggleFullscreen();
    if (r !== 'unsupported') return;
    say(isIosSafari()
      ? t('iPhone Safari cannot go fullscreen. Tap Share, then "Add to Home Screen" to play without browser bars.')
      : t('Fullscreen is not available in this browser.'));
  };
  return (
    <button type="button" className={className} aria-label={t('Fullscreen')} aria-pressed={on} title={t('Fullscreen')} onClick={click}>
      <FullscreenIcon on={on} size={compact ? 14 : 18} />
      {!compact && <span>{on ? t('Exit fullscreen') : t('Fullscreen')}</span>}
    </button>
  );
}

/**
 * iPhone Safari cannot hide its bars for a web page, so a phone gets a one-time tip to install
 * the game instead. Dismissing it is remembered on the device.
 */
export function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('kfm-install-hint') === 'off'; } catch { return false; }
  });
  if (hidden) return null;
  return (
    <div className="install-hint" role="note">
      <span aria-hidden="true">📲</span>
      <span className="txt">{t('Play without browser bars: tap Share, then "Add to Home Screen".')}</span>
      <button type="button" aria-label={t('Dismiss')} onClick={() => { setHidden(true); try { localStorage.setItem('kfm-install-hint', 'off'); } catch { /* private mode */ } }}>✕</button>
    </div>
  );
}
