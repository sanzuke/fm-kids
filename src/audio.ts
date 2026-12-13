// Sound: synth effects and stadium ambience made with WebAudio, plus one recorded music track.
import lobby1Url from './assets/lobby-1.mp3';
import lobby2Url from './assets/lobby-2.mp3';
import lobby3Url from './assets/lobby-3.mp3';
import crowdLoopUrl from './assets/crowd-loop.mp3';
import crowdCheerUrl from './assets/crowd-cheer.mp3';
import crowdOohUrl from './assets/crowd-ooh.mp3';
import whistleUrl from './assets/sfx-whistle.mp3';
import kickUrl from './assets/sfx-kick.mp3';
import shotUrl from './assets/sfx-shot.mp3';
import saveUrl from './assets/sfx-save.mp3';
import goalUrl from './assets/sfx-goal-party.mp3';
import rumbleUrl from './assets/stadium-rumble.mp3';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxOn = true;
let musicOn = true;
let vol = 0.6;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = vol;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function configureAudio(s: { sound: boolean; music: boolean; volume: number }) {
  sfxOn = s.sound;
  vol = s.volume;
  if (master) master.gain.value = vol;
  if (s.music !== musicOn) {
    musicOn = s.music;
    if (!musicOn) {
      stopMusic();
      stopCrowd();
    } else if (crowdWanted) startCrowd();
    else if (musicWanted) startMusic();
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.2, delay = 0, slide = 0) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, gain = 0.15, delay = 0, freq = 1200) {
  const c = ac();
  if (!c || !master) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(master);
  src.start(c.currentTime + delay);
}

// Match effects generated with ElevenLabs. They are decoded once and played through the
// same master volume as everything else; the old synth tones remain as an offline fallback.
type MatchSfx = 'whistle' | 'kick' | 'shot' | 'save' | 'goal';
const MATCH_SFX_URLS: Record<MatchSfx, string> = {
  whistle: whistleUrl, kick: kickUrl, shot: shotUrl, save: saveUrl, goal: goalUrl,
};
let matchSfx: Partial<Record<MatchSfx, AudioBuffer>> = {};
let matchSfxLoading: Promise<void> | null = null;
let matchSfxFailed = false;
let lastWhistle = 0;
let lastShot = 0;

function loadMatchSfx(c: AudioContext): Promise<void> {
  matchSfxLoading ??= (async () => {
    try {
      const entries = await Promise.all(
        (Object.keys(MATCH_SFX_URLS) as MatchSfx[]).map(async (name) =>
          [name, await c.decodeAudioData(await (await fetch(MATCH_SFX_URLS[name])).arrayBuffer())] as const),
      );
      matchSfx = Object.fromEntries(entries) as typeof matchSfx;
    } catch {
      matchSfxFailed = true;
    }
  })();
  return matchSfxLoading;
}

function playMatchSfx(name: MatchSfx, gain: number, fallback: () => void) {
  if (!sfxOn) return;
  const c = ac();
  if (!c || !master) return;
  const buf = matchSfx[name];
  if (!buf) {
    // Start decoding in the background, but never replay the sample after the fallback —
    // playing both would stack two versions of the same effect on top of each other.
    if (!matchSfxLoading && !matchSfxFailed) void loadMatchSfx(c);
    fallback();
    return;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(master);
  src.start();
}

const synth = {
  kick: () => (tone(180, 0.09, 'sine', 0.3, 0, -90), noise(0.05, 0.1, 0, 800)),
  // a soft leather swish instead of a loud "pow"
  shot: () => (noise(0.14, 0.1, 0, 1700), tone(160, 0.08, 'sine', 0.14, 0, -60)),
  whistle: () => tone(2350, 1.4, 'sine', 0.13),
  save: () => (noise(0.12, 0.25, 0, 500), tone(200, 0.1, 'square', 0.1)),
  goal: () => {
    if (!crowdBus) noise(1.4, 0.14, 0, 900);
    // clap texture for roughly two seconds in the offline fallback
    for (let i = 0; i < 10; i++) noise(0.045, 0.055, i * 0.17, 1800);
    [659, 880, 1175].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.09));
  },
};

export const sfx = {
  click: () => sfxOn && tone(660, 0.07, 'triangle', 0.15),
  good: () => sfxOn && (tone(523, 0.1, 'triangle', 0.18), tone(784, 0.15, 'triangle', 0.18, 0.09)),
  bad: () => sfxOn && tone(220, 0.2, 'sawtooth', 0.12, 0, -80),
  kick: () => playMatchSfx('kick', 0.75, synth.kick),
  shot: () => {
    if (!sfxOn) return;
    const now = ctx?.currentTime ?? 0;
    if (now - lastShot < 0.5) return; // shots can fire repeatedly in a tight sequence
    lastShot = now;
    playMatchSfx('shot', 0.5, synth.shot);
  },
  whistle: () => {
    if (!sfxOn) return;
    const now = ctx?.currentTime ?? 0;
    if (now - lastWhistle < 2.6) return; // the new whistle is a long single blast
    lastWhistle = now;
    playMatchSfx('whistle', 0.45, synth.whistle);
  },
  save: () => playMatchSfx('save', 0.8, synth.save),
  // party poppers / tiny firecrackers; the crowd roar is played separately by the controller
  goal: () => playMatchSfx('goal', 0.85, synth.goal),
  coin: () => sfxOn && (tone(988, 0.07, 'square', 0.1), tone(1319, 0.2, 'square', 0.1, 0.07)),
};

let musicWanted = false;

// Lobby music: three short instrumental tracks generated with ElevenLabs. A different
// one is picked each time music starts and whenever a track finishes — never twice in a row.
const LOBBY_TRACKS = [lobby1Url, lobby2Url, lobby3Url];
let lastLobbyTrack = -1;
let musicEl: HTMLAudioElement | null = null;
let musicBus: GainNode | null = null;
let musicPlaying = false;
let pauseTimer: number | undefined;
let switchTimer: number | undefined;
const MUSIC_LEVEL = 0.55;
const FADE_MS = 260;

function pickLobbyTrack() {
  let i = Math.floor(Math.random() * LOBBY_TRACKS.length);
  if (i === lastLobbyTrack) i = (i + 1 + Math.floor(Math.random() * (LOBBY_TRACKS.length - 1))) % LOBBY_TRACKS.length;
  lastLobbyTrack = i;
  return LOBBY_TRACKS[i];
}

function fadeInMusic(c: AudioContext) {
  if (!musicBus) return;
  musicBus.gain.cancelScheduledValues(c.currentTime);
  musicBus.gain.setValueAtTime(0.0001, c.currentTime);
  musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, c.currentTime + 0.6);
}

function playLobbyTrack(c: AudioContext) {
  if (!musicEl) return;
  musicEl.src = pickLobbyTrack();
  fadeInMusic(c);
  // play() is refused until the player has tapped once; the splash tap calls this again
  void musicEl.play().catch(() => {
    musicPlaying = false;
  });
}

export function startMusic() {
  musicWanted = true;
  if (!musicOn || crowdWanted || musicPlaying) return;
  const c = ac();
  if (!c || !master) return;
  if (!musicEl) {
    musicEl = new Audio();
    musicEl.loop = false;
    musicEl.preload = 'auto';
    musicEl.onended = () => {
      if (!musicWanted || !musicOn || crowdWanted || !ctx) return;
      playLobbyTrack(ctx);
    };
    musicBus = c.createGain();
    c.createMediaElementSource(musicEl).connect(musicBus).connect(master);
  }
  if (!musicBus) return;
  window.clearTimeout(pauseTimer);
  musicPlaying = true;
  playLobbyTrack(c);
}
export function stopMusic() {
  if (!musicPlaying || !ctx || !musicBus || !musicEl) return;
  musicPlaying = false;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, FADE_MS / 1000 / 3);
  const el = musicEl;
  window.clearTimeout(pauseTimer);
  pauseTimer = window.setTimeout(() => el.pause(), FADE_MS);
}
export function wantMusic(on: boolean) {
  musicWanted = on;
  if (on) {
    startMusic();
    // fetch the stadium sounds and match effects now so the first match starts ready
    if (ctx) {
      void loadCrowd(ctx);
      void loadMatchSfx(ctx);
    }
    // preload the lobby tracks in the background so the next song starts instantly
    if (ctx) LOBBY_TRACKS.forEach((url) => { void fetch(url); });
  } else stopMusic();
}

// Stadium ambience for watched matches, cut from one real crowd recording: a seamless
// murmur loop, a short "ooh" for shots and saves, and a roar for goals. Replaces the music while on.
const CROWD_LEVEL = 0.9;
const RUMBLE_LEVEL = 0.42;
let crowdWanted = false;
let crowdBus: GainNode | null = null;
let crowdLoop: AudioBufferSourceNode | null = null;
let crowdRumble: AudioBufferSourceNode | null = null;
let crowdSounds: { loop: AudioBuffer; cheer: AudioBuffer; ooh: AudioBuffer; rumble: AudioBuffer } | null = null;
let crowdLoading: Promise<void> | null = null;
let crowdFailed = false;
let lastOoh = 0;

function loadCrowd(c: AudioContext): Promise<void> {
  crowdLoading ??= (async () => {
    try {
      const [loop, cheer, ooh, rumble] = await Promise.all(
        [crowdLoopUrl, crowdCheerUrl, crowdOohUrl, rumbleUrl].map(async (url) =>
          c.decodeAudioData(await (await fetch(url)).arrayBuffer())),
      );
      crowdSounds = { loop, cheer, ooh, rumble };
    } catch {
      crowdFailed = true;
    }
  })();
  return crowdLoading;
}

function startCrowd() {
  if (!musicOn || crowdBus || musicPlaying) return;
  const c = ac();
  if (!c || !master) return;
  if (!crowdSounds) {
    // still downloading: start as soon as it is ready; if it cannot load, keep the music instead of silence
    void loadCrowd(c).then(() => {
      if (!crowdWanted || musicPlaying) return;
      if (crowdSounds) startCrowd();
      else if (crowdFailed && musicWanted) {
        crowdWanted = false;
        startMusic();
      }
    });
    return;
  }
  crowdBus = c.createGain();
  crowdBus.gain.setValueAtTime(0.0001, c.currentTime);
  crowdBus.gain.linearRampToValueAtTime(CROWD_LEVEL, c.currentTime + 0.8);
  crowdBus.connect(master);
  const src = c.createBufferSource();
  src.buffer = crowdSounds.loop;
  src.loop = true;
  // skip the few silent milliseconds an mp3 carries at each end, so the loop has no gap
  src.loopStart = 0.06;
  src.loopEnd = crowdSounds.loop.duration - 0.12;
  src.connect(crowdBus);
  src.start(c.currentTime, 0.06 + Math.random() * 30);
  crowdLoop = src;

  // low stadium rumble bed, generated with ElevenLabs, sits underneath the crowd recording
  const rs = c.createBufferSource();
  rs.buffer = crowdSounds.rumble;
  rs.loop = true;
  rs.loopStart = 0.08;
  rs.loopEnd = crowdSounds.rumble.duration - 0.15;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const rg = c.createGain();
  rg.gain.value = RUMBLE_LEVEL;
  rs.connect(lp).connect(rg).connect(crowdBus);
  rs.start(c.currentTime, 0.08 + Math.random() * 4);
  crowdRumble = rs;
}

function stopCrowd() {
  if (!ctx || !crowdBus) return;
  const bus = crowdBus;
  const src = crowdLoop;
  const rumbleSrc = crowdRumble;
  crowdBus = null;
  crowdLoop = null;
  crowdRumble = null;
  bus.gain.cancelScheduledValues(ctx.currentTime);
  bus.gain.setTargetAtTime(0.0001, ctx.currentTime, FADE_MS / 1000 / 3);
  src?.stop(ctx.currentTime + FADE_MS / 1000);
  rumbleSrc?.stop(ctx.currentTime + FADE_MS / 1000);
  window.setTimeout(() => bus.disconnect(), FADE_MS + 200);
}

/** Crowd reacts: 0..1, small for a shot or save, 1 for a goal. */
export function crowdCheer(intensity: number) {
  if (!ctx || !crowdBus || !crowdSounds) return;
  const big = intensity >= 1;
  // a small reaction is not repeated while the last one is still ringing
  if (!big && ctx.currentTime - lastOoh < 4) return;
  if (!big) lastOoh = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = big ? crowdSounds.cheer : crowdSounds.ooh;
  const g = ctx.createGain();
  g.gain.value = big ? 1 : 0.35 + intensity * 0.6;
  src.connect(g).connect(crowdBus);
  src.start();
}

/** Switch the backing sound to stadium ambience for a watched match, and back to music afterwards. */
export function matchAmbience(on: boolean) {
  window.clearTimeout(switchTimer);
  crowdWanted = on;
  const c = ac();
  if (!c) return;
  if (on) {
    void loadMatchSfx(c);
    void loadCrowd(c);
    // let the lobby track fade all the way out before the stadium fades in
    stopMusic();
    switchTimer = window.setTimeout(() => { if (crowdWanted) startCrowd(); }, FADE_MS + 40);
  } else {
    // let the stadium fade all the way out before the next lobby track fades in
    stopCrowd();
    switchTimer = window.setTimeout(() => {
      if (!crowdWanted && musicWanted && musicOn) startMusic();
    }, FADE_MS + 60);
  }
}
