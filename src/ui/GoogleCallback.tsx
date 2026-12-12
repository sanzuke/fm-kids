// The page Google returns to. It is a real route (auth/callback/google) so the OAuth client can
// register it. It hands the one-time code to the backend, then tells the game window how it went.
import { useEffect, useRef, useState } from 'react';
import { finishGoogleSignIn, gameHomeUrl, isGooglePopup, notifyGoogleResult } from '../api/googleAuth';
import { t } from '../i18n';
import { Btn } from './kit';

type CallbackState =
  | { status: 'working' }
  | { status: 'done' }
  | { status: 'error'; message: string; returnTo: string };

export function GoogleCallback() {
  const [state, setState] = useState<CallbackState>({ status: 'working' });
  const started = useRef(false);
  const popup = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    popup.current = isGooglePopup();
    let alive = true;
    void finishGoogleSignIn(window.location.search).then((result) => {
      if (!alive) return;
      // the game may be an iframe, so it gets the account through postMessage or storage
      notifyGoogleResult(result);
      if (result.ok) {
        if (popup.current) {
          setState({ status: 'done' });
          window.setTimeout(() => {
            try {
              window.close();
            } catch {
              // the browser may refuse to close a window it did not open
            }
          }, 700);
          return;
        }
        // a top-level callback (for example after the popup was blocked) continues in this tab
        const next = new URL(result.returnTo);
        next.searchParams.set('google', 'ok');
        window.location.replace(next.toString());
        return;
      }
      setState({ status: 'error', message: result.error ?? 'Google sign-in failed. Try again.', returnTo: result.returnTo });
    });
    return () => {
      alive = false;
    };
  }, []);

  const closeOrHome = () => {
    if (popup.current) {
      try {
        window.close();
      } catch {
        // the browser may refuse; the game is still waiting on the other tab
      }
      return;
    }
    window.location.replace(state.status === 'error' ? state.returnTo : gameHomeUrl());
  };

  return (
    <div className="callback-page">
      <div className="callback-card pop">
        <div className="callback-logo" aria-hidden="true">☁️</div>
        <h1>{t('Google sign-in')}</h1>
        {state.status === 'working' && (
          <>
            <p className="hint">{t('Connecting to Google…')}</p>
            <div className="callback-dots" aria-hidden="true"><span /><span /><span /></div>
          </>
        )}
        {state.status === 'done' && (
          <>
            <p style={{ color: 'var(--green-d)', fontWeight: 700 }}>{t('Signed in. ☁️')}</p>
            <p className="hint">{t('You can close this window.')}</p>
          </>
        )}
        {state.status === 'error' && (
          <>
            <p style={{ color: 'var(--red)', fontWeight: 700 }}>{t(state.message)}</p>
            <p className="hint">{t('Your save stays on this device. You can keep playing offline and try again later.')}</p>
            <Btn kind="green" onClick={closeOrHome}>{t(popup.current ? 'Close' : 'Back to the game')}</Btn>
          </>
        )}
      </div>
    </div>
  );
}
