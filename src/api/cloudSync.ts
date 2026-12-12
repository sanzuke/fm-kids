// Automatic cloud sync. One save per account, called the auto save, follows the player from
// browser to browser. The game still writes localStorage first, so a career never depends on
// the server being reachable; this layer only copies the newest world up and offers a newer
// cloud world back when another device played last.
import { create } from 'zustand';
import type { GameState } from '../game/types';
import { SAVE_KEY } from '../game/world';
import {
  ApiError,
  createCloudSave,
  listGameSaves,
  loadCloudSave,
  readable,
  updateCloudSave,
  useServer,
  type GameSaveSummary,
} from './server';

/** The one save this layer keeps in step. It is a normal cloud save, listed with the others. */
export const AUTO_SAVE_NAME = 'Karier utama';

const PRIMARY_KEY = 'kfm-cloud-primary';
const SYNC_AT_KEY = 'kfm-cloud-synced-at';
const SAVE_AT_KEY = 'kfm-save-at';
const AUTO_KEY = 'kfm-cloud-auto';

/**
 * A cloud save this close to the device's save is treated as this device's own upload:
 * the server stamps a moment after the local write, and a push lands after the quiet period.
 */
const REMOTE_GRACE = 10_000;
/** A local save this soon after the last sync is the copy sync just wrote, not new work. */
const DIRTY_GRACE = 2_000;
/** Quiet period after the last change before a save travels; a match commits often. */
const PUSH_DELAY = 5_000;
const RETRY_DELAY = 30_000;

function readNum(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function writeNum(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // storage blocked: sync still works for this session, it just cannot remember the id
  }
}

function readAuto(): boolean {
  try {
    return localStorage.getItem(AUTO_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeAuto(value: boolean) {
  try {
    localStorage.setItem(AUTO_KEY, value ? 'on' : 'off');
  } catch {
    // not remembered; the choice still applies now
  }
}

/** When this device's save was last written, in milliseconds. 0 for saves made before sync. */
export function localSaveAt(): number {
  return readNum(SAVE_AT_KEY);
}

/** The save on this device, for choosing "keep this copy" before the game has loaded it. */
export function readLocalWorld(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as GameState;
    return g && Array.isArray(g.players) && g.clubs ? g : null;
  } catch {
    return null;
  }
}

/** The store calls this after writing localStorage so a later sync can tell the copies apart. */
export function markLocalSave() {
  writeNum(SAVE_AT_KEY, Date.now());
}

export type SyncPhase = 'off' | 'idle' | 'syncing' | 'synced' | 'error';

/** A cloud save that differs from this device's copy and waits for the player to choose. */
export interface CloudOffer {
  save: GameSaveSummary;
  /** This device also changed since its last upload, so loading the cloud copy would lose work. */
  conflict: boolean;
  remoteAt: number;
  localAt: number;
}

interface CloudSyncStore {
  phase: SyncPhase;
  /** When the last successful upload or download finished. */
  at: number;
  error: string | null;
  auto: boolean;
  offer: CloudOffer | null;
  setAuto: (on: boolean) => void;
}

export const useCloudSync = create<CloudSyncStore>((set) => ({
  phase: 'idle',
  at: readNum(SYNC_AT_KEY),
  error: null,
  auto: readAuto(),
  offer: null,
  setAuto: (on) => {
    writeAuto(on);
    if (!on) stopPush();
    set({ auto: on, phase: on ? 'idle' : 'off', error: null });
  },
}));

/** Whether the automatic uploader may write to the cloud right now. */
let canPush = false;
/** True while the newest copy is being compared, so a push cannot race the check. */
let suspended = false;
let pending: GameState | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight: Promise<boolean> | null = null;
let again = false;
/** The save that was just downloaded should not be uploaded straight back. */
let skipNextPush = false;

function stopPush() {
  canPush = false;
  pending = null;
  if (timer) clearTimeout(timer);
  timer = undefined;
}

function cloudList(): Promise<GameSaveSummary[]> {
  return listGameSaves().then((list) => list.filter((s) => s.mode === 'cloud'));
}

/** The save this device follows: the one it last opened, or the auto save. */
function followedSave(saves: GameSaveSummary[]): GameSaveSummary | undefined {
  const id = readNum(PRIMARY_KEY);
  return saves.find((s) => s.id === id) ?? saves.find((s) => s.name === AUTO_SAVE_NAME);
}

/** The save the player is most likely to want when this device has never synced before. */
function newestSave(saves: GameSaveSummary[]): GameSaveSummary {
  return [...saves].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
}

/** Find or create the save this device uploads to. */
async function primarySave(world: GameState): Promise<GameSaveSummary> {
  const saves = await cloudList();
  const found = saves.length ? followedSave(saves) : undefined;
  if (found) return found;
  try {
    return await createCloudSave(AUTO_SAVE_NAME, world);
  } catch (e) {
    // two devices can create the auto save at the same moment; the second one reuses it
    if (e instanceof ApiError && e.status === 409) {
      const again = await cloudList();
      const existing = again.find((s) => s.name === AUTO_SAVE_NAME);
      if (existing) return existing;
    }
    throw e;
  }
}

function schedule(delay = PUSH_DELAY) {
  if (typeof window === 'undefined') return;
  if (timer) clearTimeout(timer);
  timer = window.setTimeout(() => void flush(), delay);
}

async function flush(): Promise<boolean> {
  if (inFlight) {
    again = true;
    return inFlight;
  }
  const world = pending;
  if (!world) return false;
  pending = null;
  inFlight = push(world).finally(() => {
    inFlight = null;
    if (again) {
      again = false;
      schedule();
    }
  });
  return inFlight;
}

/** Upload the running world now, bypassing the quiet period. */
export async function pushNow(world: GameState): Promise<boolean> {
  if (!useServer.getState().token) return false;
  pending = null;
  if (timer) clearTimeout(timer);
  return push(world);
}

async function push(world: GameState): Promise<boolean> {
  if (!useServer.getState().token) return false;
  useCloudSync.setState({ phase: 'syncing', error: null });
  try {
    const save = await primarySave(world);
    await updateCloudSave(save.id, world);
    writeNum(PRIMARY_KEY, save.id);
    writeNum(SYNC_AT_KEY, Date.now());
    canPush = true;
    useCloudSync.setState({ phase: 'synced', at: Date.now(), error: null, offer: null });
    return true;
  } catch (e) {
    useCloudSync.setState({ phase: 'error', error: readable(e) });
    // keep the newest world and try again later; a short connection drop should not lose it
    if (useCloudSync.getState().auto && useServer.getState().token) {
      pending = world;
      schedule(RETRY_DELAY);
    }
    return false;
  }
}

/**
 * A change happened. It is uploaded after a quiet period when this device is the newest copy.
 * Nothing travels while the copies are still being compared or while the cloud is ahead.
 */
export function queueCloudSave(world: GameState) {
  if (skipNextPush) {
    skipNextPush = false;
    pending = null;
    return;
  }
  pending = world;
  if (!canPush || suspended || !useCloudSync.getState().auto || !useServer.getState().token) return;
  schedule();
}

export type PrepareResult =
  | { kind: 'none' }
  /** This device is the newest copy; the caller can upload it. */
  | { kind: 'push' }
  /** The cloud has a save this device should show or load. */
  | { kind: 'offer'; offer: CloudOffer };

let preparing: Promise<PrepareResult> | null = null;

/**
 * Compare this device's save with the account's cloud save. Safe to call more than once: a
 * second call while the first is running waits for the same answer.
 */
export function prepareCloud(localWorld: GameState | null, hasLocal: boolean): Promise<PrepareResult> {
  if (!preparing) preparing = runPrepare(localWorld, hasLocal).finally(() => { preparing = null; });
  return preparing;
}

async function runPrepare(localWorld: GameState | null, hasLocal: boolean): Promise<PrepareResult> {
  const { token } = useServer.getState();
  if (!token) {
    stopPush();
    useCloudSync.setState({ phase: 'off', offer: null });
    return { kind: 'none' };
  }
  if (!useCloudSync.getState().auto) {
    stopPush();
    useCloudSync.setState({ phase: 'off' });
    return { kind: 'none' };
  }
  suspended = true;
  useCloudSync.setState({ phase: 'syncing', error: null });
  try {
    const saves = await cloudList();
    // signing out while the list was loading must not bring a cloud world back
    if (useServer.getState().token !== token) return { kind: 'none' };
    const localAt = localSaveAt();
    const syncedAt = readNum(SYNC_AT_KEY);
    const dirty = hasLocal && (!localAt || localAt > syncedAt + DIRTY_GRACE);

    if (saves.length === 0) {
      canPush = true;
      useCloudSync.setState({ phase: localWorld ? 'synced' : 'idle', offer: null });
      return localWorld ? { kind: 'push' } : { kind: 'none' };
    }

    const followed = followedSave(saves);
    const primary = followed ?? newestSave(saves);
    const remoteAt = Date.parse(primary.updated_at) || 0;

    if (!hasLocal) {
      canPush = false;
      const offer: CloudOffer = { save: primary, conflict: false, remoteAt, localAt: 0 };
      useCloudSync.setState({ phase: 'idle', offer });
      return { kind: 'offer', offer };
    }

    if (remoteAt > localAt + REMOTE_GRACE) {
      canPush = false;
      const offer: CloudOffer = { save: primary, conflict: dirty, remoteAt, localAt };
      useCloudSync.setState({ phase: 'idle', offer });
      return { kind: 'offer', offer };
    }

    // this device holds the newest copy
    if (followed) writeNum(PRIMARY_KEY, followed.id);
    canPush = true;
    useCloudSync.setState({ phase: 'synced', at: syncedAt, offer: null });
    return localWorld ? { kind: 'push' } : { kind: 'none' };
  } catch (e) {
    canPush = false;
    useCloudSync.setState({ phase: 'error', error: readable(e) });
    return { kind: 'none' };
  } finally {
    suspended = false;
  }
}

/** Download one cloud save and make it the save this device keeps in step. */
export async function openCloudSave(save: GameSaveSummary): Promise<GameState | null> {
  useCloudSync.setState({ phase: 'syncing', error: null });
  try {
    const world = await loadCloudSave(save.id);
    writeNum(PRIMARY_KEY, save.id);
    writeNum(SYNC_AT_KEY, Date.now());
    canPush = true;
    skipNextPush = true;
    useCloudSync.setState({ phase: 'synced', at: Date.now(), offer: null, error: null });
    return world;
  } catch (e) {
    useCloudSync.setState({ phase: 'error', error: readable(e) });
    return null;
  }
}

/** Download the cloud save the last comparison found. */
export function loadOffer(): Promise<GameState | null> {
  const offer = useCloudSync.getState().offer;
  return offer ? openCloudSave(offer.save) : Promise.resolve(null);
}

/** Keep this device's copy and upload it over the cloud save. */
export async function keepLocal(world: GameState): Promise<boolean> {
  canPush = true;
  useCloudSync.setState({ offer: null });
  return push(world);
}

/** Forget the account's sync state when the player signs out or switches accounts. */
export function resetCloud() {
  stopPush();
  skipNextPush = false;
  preparing = null;
  try {
    localStorage.removeItem(PRIMARY_KEY);
    localStorage.removeItem(SYNC_AT_KEY);
  } catch {
    // storage blocked
  }
  useCloudSync.setState({ phase: 'off', at: 0, error: null, offer: null });
}

/** The player turned automatic sync back on; compare again with the account's save. */
export function resumeCloud(localWorld: GameState | null, hasLocal: boolean): Promise<PrepareResult> {
  useCloudSync.getState().setAuto(true);
  return prepareCloud(localWorld, hasLocal);
}
