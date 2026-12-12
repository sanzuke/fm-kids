// The visible half of automatic cloud sync: the menu button that opens a career on a new
// device, the sync card in Settings, the topbar status and the banner shown when the cloud
// and this device both moved.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { Btn, Modal } from './kit';
import { SignInForm } from './Online';
import { listGameSaves, readable, useServer, type GameSaveSummary } from '../api/server';
import {
  AUTO_SAVE_NAME,
  keepLocal,
  loadOffer,
  openCloudSave,
  prepareCloud,
  pushNow,
  readLocalWorld,
  resetCloud,
  resumeCloud,
  useCloudSync,
} from '../api/cloudSync';
import { sfx } from '../audio';
import { t, tx } from '../i18n';

function when(at: number | string): string {
  const d = typeof at === 'number' ? new Date(at) : new Date(at);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

/** Sort the auto save first, then the most recently updated. */
function order(saves: GameSaveSummary[]): GameSaveSummary[] {
  return [...saves].sort((a, b) => {
    if (a.name === AUTO_SAVE_NAME) return -1;
    if (b.name === AUTO_SAVE_NAME) return 1;
    return Date.parse(b.updated_at) - Date.parse(a.updated_at);
  });
}

/**
 * Runs once the account and the game are known: compares the two copies, uploads when this
 * device is ahead, and pulls a newer cloud copy when this device has nothing unsynced.
 */
export function CloudSyncGate() {
  const token = useServer((s) => s.token);
  const email = useServer((s) => s.user?.email ?? '');
  const g = useStore((s) => s.g);
  const hasSave = useStore((s) => s.hasSave);
  const adopt = useStore((s) => s.adopt);
  const say = useStore((s) => s.say);
  const ran = useRef('');

  useEffect(() => {
    if (!token) {
      resetCloud();
      ran.current = '';
      return;
    }
    const key = `${email}:${g ? 'game' : 'menu'}`;
    if (ran.current === key) return;
    ran.current = key;
    void prepareCloud(g, hasSave).then(async (res) => {
      if (useServer.getState().token !== token) return;
      if (res.kind === 'push') {
        if (g) await pushNow(g);
        return;
      }
      // the device has no unsynced changes, so the newer cloud copy can take over silently
      if (res.kind === 'offer' && !res.offer.conflict && g) {
        const world = await loadOffer();
        if (world) {
          adopt(world);
          say('Cloud save loaded. ☁️');
        }
      }
    });
    // `ran` is a plain ref object: changing it must not start another pass
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, email, g, hasSave]);

  return null;
}

/** The topbar cloud: a quiet sign that the career is online. */
export function CloudStatus() {
  const token = useServer((s) => s.token);
  const phase = useCloudSync((s) => s.phase);
  const at = useCloudSync((s) => s.at);
  const offer = useCloudSync((s) => s.offer);
  const go = useStore((s) => s.go);
  if (!token) return null;
  const icon = offer?.conflict ? '☁️❗' : phase === 'syncing' ? '☁️…' : phase === 'error' ? '☁️⚠️' : '☁️';
  const title = offer?.conflict
    ? t('A newer cloud save is waiting.')
    : phase === 'syncing'
      ? t('Syncing…')
      : phase === 'error'
        ? t('Cloud sync failed.')
        : at
          ? t('Synced {when}', { when: when(at) })
          : t('Cloud sync is on.');
  return (
    <button
      className="pill wide-only"
      title={title}
      aria-label={title}
      style={{ border: 0, color: '#fff', cursor: 'pointer', fontFamily: 'inherit' }}
      onClick={() => go('settings')}
    >
      {icon}
    </button>
  );
}

/** A wide, hard-to-miss strip when the cloud and this device both changed. */
export function CloudBanner() {
  const offer = useCloudSync((s) => s.offer);
  const { g, adopt, say } = useStore();
  if (!offer?.conflict) return null;
  return (
    <div className="cloud-banner">
      <span style={{ fontSize: 20 }}>☁️</span>
      <span className="grow">{t('The cloud save is newer than this device. Choose which copy to keep.')}</span>
      <Btn small kind="green" onClick={async () => {
        const world = await loadOffer();
        if (world) {
          adopt(world);
          say('Cloud save loaded. ☁️');
        }
      }}>{t('Load cloud')}</Btn>
      <Btn small kind="blue" onClick={async () => {
        const world = g ?? readLocalWorld();
        if (world && (await keepLocal(world))) say('This device save was uploaded. ☁️');
      }}>{t('Keep this device')}</Btn>
    </div>
  );
}

/**
 * The menu's door to the cloud: sign in on a new browser, then open the career kept there.
 * It also lists every cloud save, so a player with more than one career can pick.
 */
export function CloudMenuButton() {
  const { token, user, signOut } = useServer();
  const { g, hasSave, adopt, say, saveNow } = useStore();
  const offer = useCloudSync((s) => s.offer);
  const syncError = useCloudSync((s) => s.error);
  const [open, setOpen] = useState(false);
  const [saves, setSaves] = useState<GameSaveSummary[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!token) {
      setSaves(null);
      return;
    }
    try {
      setSaves(order((await listGameSaves()).filter((s) => s.mode === 'cloud')));
      setError(null);
    } catch (e) {
      setError(readable(e));
    }
  };

  useEffect(() => {
    if (open) void refresh();
    // refresh whenever the dialog opens or the account changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token]);

  const afterSignIn = async () => {
    setBusy(true);
    setError(null);
    const res = await prepareCloud(g, hasSave);
    setBusy(false);
    // a browser with no career of its own can go straight into the cloud one
    if (res.kind === 'offer' && !hasSave) {
      const world = await loadOffer();
      if (world) {
        adopt(world);
        setOpen(false);
        sfx.good();
        say('Cloud save loaded. ☁️');
        return;
      }
    }
    await refresh();
  };

  const load = async (s: GameSaveSummary) => {
    if (hasSave && !window.confirm(t('Load this save? Your current local save will be replaced.'))) return;
    setBusy(true);
    setError(null);
    const world = await openCloudSave(s);
    setBusy(false);
    if (world) {
      adopt(world);
      setOpen(false);
      sfx.good();
      say('Cloud save loaded. ☁️');
    } else {
      const message = useCloudSync.getState().error;
      if (message) setError(message);
    }
  };

  const keepHere = async () => {
    const world = g ?? readLocalWorld();
    if (!world) return;
    setBusy(true);
    const ok = await keepLocal(world);
    setBusy(false);
    if (ok) {
      sfx.good();
      say('This device save was uploaded. ☁️');
      await refresh();
    } else {
      const message = useCloudSync.getState().error;
      if (message) setError(message);
    }
  };

  const openDialog = async () => {
    // no local career: the cloud copy is the only thing to continue
    if (offer && !hasSave) {
      const world = await loadOffer();
      if (world) {
        adopt(world);
        sfx.good();
        say('Cloud save loaded. ☁️');
        return;
      }
    }
    setOpen(true);
  };

  const label = offer && !hasSave
    ? t('☁️ Continue from cloud')
    : offer
      ? t('☁️ Cloud save is newer')
      : token
        ? t('☁️ Cloud')
        : t('☁️ Play on another device');

  return (
    <>
      <Btn kind={offer ? 'green' : 'blue'} onClick={() => void openDialog()}>{label}</Btn>
      {open && (
        <Modal title={t('☁️ Cloud saves')} onClose={() => setOpen(false)}>
          {!token ? (
            <>
              <p className="hint">{t('Sign in to open the same career on another browser or phone.')}</p>
              <div style={{ marginTop: 8 }}>
                <SignInForm onSignedIn={() => void afterSignIn()} />
              </div>
            </>
          ) : (
            <>
              <p className="hint">{t('Signed in as {name}.', { name: user?.email ?? '' })}</p>

              {offer && (
                <div className="cloud-offer">
                  <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 22 }}>☁️</span>
                    <span className="grow" style={{ minWidth: 160 }}>
                      <b>{offer.conflict ? t('☁️ Cloud save is newer') : t('☁️ Cloud save available')}</b>
                      <div className="hint">
                        {offer.save.club?.name ?? offer.save.name} · {t('Season {n}', { n: offer.save.season })} · {t('Updated {when}', { when: when(offer.remoteAt) })}
                      </div>
                    </span>
                    <Btn small kind="green" disabled={busy} onClick={() => void load(offer.save)}>{t('Load')}</Btn>
                    {hasSave && <Btn small kind="blue" disabled={busy} onClick={() => void keepHere()}>{t('Keep this device')}</Btn>}
                  </div>
                </div>
              )}

              {(g || hasSave) && (
                <div className="row" style={{ marginTop: 10 }}>
                  <Btn kind="green" disabled={busy} onClick={async () => {
                    const world = g ?? readLocalWorld();
                    if (!world) return;
                    setBusy(true);
                    const ok = await keepLocal(world);
                    setBusy(false);
                    if (ok) {
                      sfx.good();
                      say('Saved to the cloud. ☁️');
                      await refresh();
                    }
                  }}>{busy ? t('Please wait…') : t('☁️ Save this career now')}</Btn>
                </div>
              )}

              <div style={{ marginTop: 10 }}>
                {saves === null ? (
                  <p className="muted">{t('Loading…')}</p>
                ) : saves.length === 0 ? (
                  <p className="muted">{t('No cloud saves yet.')}</p>
                ) : (
                  saves.map((s) => (
                    <div key={s.id} className="news" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                      <span>☁️</span>
                      <span className="grow" style={{ minWidth: 160 }}>
                        <b>{s.name}</b>{s.club?.name ? ` · ${s.club.name}` : ''}
                        <span className="muted"> · {t('Season {n}', { n: s.season })}</span>
                        <div className="hint">{t('Updated {when}', { when: when(s.updated_at) })}</div>
                      </span>
                      <Btn small kind="blue" disabled={busy} onClick={() => void load(s)}>{t('Load')}</Btn>
                    </div>
                  ))
                )}
              </div>

              <div className="row" style={{ marginTop: 12 }}>
                <Btn small kind="ghost" onClick={() => { saveNow(); signOut(); setOpen(false); say('Signed out.'); }}>{t('Sign out')}</Btn>
              </div>
            </>
          )}
          {(error ?? syncError) && <p style={{ color: 'var(--red)', fontWeight: 700 }}>{tx(error ?? syncError ?? '')}</p>}
        </Modal>
      )}
    </>
  );
}

/** The Settings card: sync state, the on/off switch and a manual upload. */
export function CloudSyncCard() {
  const token = useServer((s) => s.token);
  const { g, hasSave, adopt, say } = useStore();
  const { auto, setAuto, phase, at, error, offer } = useCloudSync();
  const [busy, setBusy] = useState(false);

  if (!token) {
    return (
      <div className="card">
        <h2>{t('☁️ Automatic sync')}</h2>
        <p className="hint">{t('Sign in below to keep this career online and open it on another browser or phone.')}</p>
      </div>
    );
  }

  const status = phase === 'syncing'
    ? t('Syncing…')
    : phase === 'error'
      ? t('Cloud sync failed.')
      : at
        ? t('Synced {when}', { when: when(at) })
        : t('Waiting for a change…');

  return (
    <div className="card">
      <h2>{t('☁️ Automatic sync')}</h2>
      <p className="hint">{auto ? status : t('Automatic sync is off.')}</p>
      {offer && (
        <div className="cloud-offer">
          <b>{offer.conflict ? t('☁️ Cloud save is newer') : t('☁️ Cloud save available')}</b>
          <div className="hint">
            {offer.save.club?.name ?? offer.save.name} · {t('Season {n}', { n: offer.save.season })} · {t('Updated {when}', { when: when(offer.remoteAt) })}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <Btn small kind="green" disabled={busy} onClick={async () => {
              const world = await loadOffer();
              if (world) {
                adopt(world);
                say('Cloud save loaded. ☁️');
              }
            }}>{t('Load')}</Btn>
            {hasSave && <Btn small kind="blue" disabled={busy} onClick={async () => {
              const world = g ?? readLocalWorld();
              if (world && (await keepLocal(world))) say('This device save was uploaded. ☁️');
            }}>{t('Keep this device')}</Btn>}
          </div>
        </div>
      )}
      <div className="row" style={{ marginTop: 10, flexWrap: 'wrap' }}>
        <Btn
          kind={auto ? 'green' : 'ghost'}
          onClick={() => {
            if (auto) setAuto(false);
            else void resumeCloud(g ?? readLocalWorld(), hasSave);
          }}
        >
          {auto ? t('☁️ Automatic sync on') : t('☁️ Automatic sync off')}
        </Btn>
        <Btn kind="blue" disabled={busy || !g || !!offer} onClick={async () => {
          if (!g) return;
          setBusy(true);
          const ok = await pushNow(g);
          setBusy(false);
          if (ok) {
            sfx.good();
            say('Saved to the cloud. ☁️');
          }
        }}>{busy ? t('Please wait…') : t('☁️ Sync now')}</Btn>
      </div>
      {error && <p style={{ color: 'var(--red)', fontWeight: 700 }}>{tx(error)}</p>}
    </div>
  );
}
