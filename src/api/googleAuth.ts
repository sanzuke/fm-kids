// Google's browser redirect flow. The game opens a popup (Google refuses to be framed, and the
// game may itself be inside the editor's iframe), sends the player to Google with a PKCE
// challenge, and Google returns a one-time code to auth/callback/google. The backend exchanges
// that code for an ID token; the client secret stays on the server.
import { useServer } from './server';

/** The Web OAuth client ID baked into the build. Empty when Google login is not configured. */
export const googleClientId = ((import.meta as unknown as { env?: { VITE_GOOGLE_CLIENT_ID?: string } }).env?.VITE_GOOGLE_CLIENT_ID ?? '').trim();

const PENDING_KEY = 'kfm-google-oauth';
const RESULT_KEY = 'kfm-google-result';
const AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

interface PendingGoogleLogin {
  state: string;
  verifier: string;
  redirectUri: string;
  returnTo: string;
  /** True when the game opened a popup; Google's cross-origin policy may drop window.opener. */
  popup?: boolean;
}

export interface GoogleAuthData {
  user: { name: string; email: string };
  token: string;
}

export interface GoogleCallbackResult {
  ok: boolean;
  /** An English message key the game can translate. */
  error?: string;
  returnTo: string;
  data?: GoogleAuthData;
}

export interface GoogleAuthMessage extends GoogleCallbackResult {
  type: 'kfm-google-auth';
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomToken(bytes: number): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return base64url(buffer);
}

/** The page Google returns to. It keeps any base path the game is published under. */
export function googleRedirectUri(): string {
  return new URL('auth/callback/google/', document.baseURI).href;
}

/** The game's own start page, without the callback query. */
export function gameHomeUrl(): string {
  const marker = '/auth/callback/google/';
  const path = window.location.pathname;
  // a host that serves the app on the callback path would otherwise send the player back to
  // /auth/callback/ instead of the game root
  const base = path.endsWith(marker)
    ? `${path.slice(0, -marker.length)}/`.replace(/\/+/g, '/')
    : new URL('.', document.baseURI).pathname;
  return new URL(base, window.location.origin).href;
}

function readPending(): PendingGoogleLogin | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingGoogleLogin>;
    if (!value.state || !value.verifier || !value.redirectUri || !value.returnTo) return null;
    return value as PendingGoogleLogin;
  } catch {
    return null;
  }
}

function clearPending(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // storage blocked: the page still shows its own error
  }
}

function closePopup(popup: Window | null): void {
  try {
    popup?.close();
  } catch {
    // the window may already be gone
  }
}

/**
 * Open Google in a popup and leave the game where it is. This must be called from the click
 * handler so the browser allows the popup; the challenge is computed after the window opens.
 */
export async function startGoogleSignIn(): Promise<void> {
  if (!googleClientId) throw new Error('Google sign-in is not configured in this build.');
  if (!window.crypto?.subtle) throw new Error('Google sign-in needs a secure connection.');

  const popup = window.open('', 'kfm-google', 'popup=yes,width=520,height=680');
  if (!popup) throw new Error('Allow popups to sign in with Google.');

  try {
    const state = randomToken(32);
    const verifier = randomToken(64);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    const challenge = base64url(new Uint8Array(digest));
    const redirectUri = googleRedirectUri();
    const returnTo = gameHomeUrl();

    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify({ state, verifier, redirectUri, returnTo, popup: true } satisfies PendingGoogleLogin));
    } catch {
      throw new Error('This browser is blocking the storage Google sign-in needs.');
    }

    const params = new URLSearchParams({
      client_id: googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    if (popup.closed) throw new Error('Google sign-in was cancelled.');
    popup.location.href = `${AUTH_ENDPOINT}?${params.toString()}`;
  } catch (e) {
    closePopup(popup);
    throw e instanceof Error ? e : new Error('Google sign-in is not available right now.');
  }
}

/**
 * Finish the redirect on the callback page. It checks the state, sends the code and verifier
 * to the backend, and leaves the account token in the same store the email form uses.
 */
export async function finishGoogleSignIn(search: string): Promise<GoogleCallbackResult> {
  const params = new URLSearchParams(search);
  const pending = readPending();
  const returnTo = pending?.returnTo ?? gameHomeUrl();

  const denied = params.get('error');
  if (denied) {
    clearPending();
    return {
      ok: false,
      error: denied === 'access_denied' ? 'Google sign-in was cancelled.' : 'Google sign-in failed. Try again.',
      returnTo,
    };
  }

  const code = params.get('code') ?? '';
  const state = params.get('state') ?? '';
  if (!pending) {
    return { ok: false, error: 'The Google sign-in session expired. Try again.', returnTo };
  }
  if (!code || !state || state !== pending.state) {
    clearPending();
    return { ok: false, error: 'Google sign-in failed. Try again.', returnTo };
  }

  const ok = await useServer.getState().signInWithGoogleCode(code, pending.redirectUri, pending.verifier);
  const error = useServer.getState().error ?? undefined;
  clearPending();

  if (!ok) return { ok: false, error: error ?? 'Google sign-in failed. Try again.', returnTo };

  const account = useServer.getState();
  if (!account.user || !account.token) {
    return { ok: false, error: 'Google sign-in failed. Try again.', returnTo };
  }
  return { ok: true, returnTo, data: { user: account.user, token: account.token } };
}

/**
 * Whether this callback page runs in the popup that the game opened. Google sends COOP headers
 * that can sever window.opener, so the pending login records that a popup was used.
 */
export function isGooglePopup(): boolean {
  if (window.opener && !window.opener.closed) return true;
  return readPending()?.popup === true;
}

/**
 * Tell the game window how the popup finished. A direct postMessage reaches an opener; the
 * storage entry also reaches a game tab when Google has severed window.opener, and survives a
 * game reload. The game removes the entry once it has handled it.
 */
export function notifyGoogleResult(result: GoogleCallbackResult): void {
  const payload: GoogleAuthMessage = { type: 'kfm-google-auth', ...result };
  try {
    window.opener?.postMessage(payload, window.location.origin);
  } catch {
    // a closed or cross-origin opener: the storage entry below still reaches the game
  }
  try {
    localStorage.setItem(RESULT_KEY, JSON.stringify({ ...payload, at: Date.now() }));
  } catch {
    // storage blocked: the opener message is the only channel
  }
}

/** Read and clear a result left by the callback page. Stale entries are ignored. */
export function takeGoogleResult(): GoogleAuthMessage | null {
  try {
    const raw = localStorage.getItem(RESULT_KEY);
    if (!raw) return null;
    localStorage.removeItem(RESULT_KEY);
    const value = JSON.parse(raw) as Partial<GoogleAuthMessage> & { at?: number };
    if (value.type !== 'kfm-google-auth' || typeof value.ok !== 'boolean') return null;
    // a result left over from an old attempt must not sign the player in later
    if (typeof value.at === 'number' && Date.now() - value.at > 15 * 60 * 1000) return null;
    return value as GoogleAuthMessage;
  } catch {
    return null;
  }
}
