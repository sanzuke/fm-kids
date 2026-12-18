import { useEffect, useMemo, useRef, useState } from 'react';
import { useG, useStore } from '../store';
import { Btn, Logo, Modal, OvrBadge, PosBadge, ShirtNo } from './kit';
import { MatchEngine, type MatchResult, MATCH_SECONDS } from '../game/engine';
import type { ReactNode } from 'react';
import { MatchController, type MatchMode } from '../match/controller';
import { finishUserMatch, matchSetups, playFriendly, playContinental, playWorldCup, playChallenge, challengeResult, userFixture, P, type UserMatchOutcome } from '../game/world';
import type { FriendChallenge } from '../game/types';
import { reportChallengeResult } from '../api/challenges';
import { readable } from '../api/server';
import type { Fixture } from '../game/types';
import { matchAmbience, sfx } from '../audio';
import { FullscreenButton } from './Fullscreen';
import { t, tx } from '../i18n';
import { getMatchStyle, setMatchStyle, MATCH_STYLES, type MatchStyle } from '../match/styles';

interface Snap {
  minute: number;
  score: [number, number];
  phase: string;
  subs: [number, number];
  feed: { id: number; text: string }[];
  paused: boolean;
  controlled: number | null;
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16);
  if (Number.isNaN(n)) return false;
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
}

function snap(ctl: MatchController): Snap {
  const e = ctl.engine;
  return {
    minute: e.minute, score: [e.score[0], e.score[1]], phase: e.phase, subs: [e.subsLeft[0], e.subsLeft[1]], paused: ctl.paused,
    feed: e.events.filter((ev) => ev.type !== 'kickoff' && ev.t > e.time - 9 && e.time - ev.t < 9).slice(-3).map((ev, i) => ({ id: ev.t * 1000 + i, text: ev.text })),
    controlled: e.controlled?.id ?? null,
  };
}

function StatsPanel({ engine, res, extra }: { engine: MatchEngine; res: MatchResult; extra?: ReactNode }) {
  const [h, a] = engine.setups;
  const rows: [string, number, number][] = [
    ['Possession %', res.stats[0].poss, res.stats[1].poss], ['Shots', res.stats[0].shots, res.stats[1].shots],
    ['On target', res.stats[0].sot, res.stats[1].sot], ['Passes', res.stats[0].passOk, res.stats[1].passOk],
    ['Tackles', res.stats[0].tackles, res.stats[1].tackles], ['Fouls', res.stats[0].fouls, res.stats[1].fouls],
    ['Corners', res.stats[0].corners, res.stats[1].corners], ['Offsides', res.stats[0].offsides, res.stats[1].offsides],
    ['Yellow cards', res.stats[0].yellows, res.stats[1].yellows], ['Red cards', res.stats[0].reds, res.stats[1].reds],
  ];
  const goals = res.events.filter((e) => e.type === 'goal');
  const best = res.players.slice().sort((p, q) => q.rating - p.rating)[0];
  return (
    <div>
      <div className="ft-cols">
        <div>
          <div className="statrow" style={{ fontSize: 14 }}><b>{h.name}</b><span /><b>{a.name}</b></div>
          {rows.map(([l, x, y]) => (
            <div className="statrow" key={l}>
              <span>{x}</span><span className="muted">{t(l)}</span><span>{y}</span>
              <div className="sbar"><i style={{ width: `${(x / Math.max(1, x + y)) * 100}%`, background: h.color }} /><i style={{ width: `${(y / Math.max(1, x + y)) * 100}%`, background: a.color }} /></div>
            </div>
          ))}
        </div>
        <div>
          {goals.length > 0 && <h3 style={{ marginBottom: 4 }}>{t('⚽ Goals')}</h3>}
          {goals.length > 0 && <div>{goals.map((e, i) => <div key={i} className="news">{tx(e.text)}</div>)}</div>}
          {extra && <div style={{ marginTop: 8 }}>{extra}</div>}
          {best && <p style={{ marginTop: 8 }}>⭐ <b>{t('Player of the match:')}</b> {best.name} ({best.rating})</p>}
          {goals.length === 0 && !best && <p className="hint">{t('No goals in this match.')}</p>}
        </div>
      </div>
    </div>
  );
}

export function MatchScreen() {
  const g = useG();
  const { params, go, commit, say } = useStore();
  const stageRef = useRef<HTMLDivElement>(null);
  const [fixture] = useState<Fixture | undefined>(() =>
    params.continental ? playContinental(g) ?? undefined :
    params.worldcup ? playWorldCup(g) ?? undefined :
    params.challenge ? playChallenge(g, (params.challenge as { ch: FriendChallenge; home: boolean }).ch, (params.challenge as { ch: FriendChallenge; home: boolean }).home) :
    params.friendly ? playFriendly(g, (params.friendly as { opp: number }).opp, (params.friendly as { home: boolean }).home) : userFixture(g));
  const mode = ((params.mode as MatchMode) ?? g.settings.defaultMode) as MatchMode;
  const ctl = useMemo(() => {
    if (!fixture) return null;
    const [h, a] = matchSetups(g, fixture);
    const c = new MatchController(new MatchEngine(h, a), mode);
    if (mode === 'quick') c.skipToEnd();
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [s, setS] = useState<Snap | null>(() => (ctl ? snap(ctl) : null));
  const [speed, setSpeed] = useState(1);
  const [cur, setCur] = useState<MatchMode>(mode);
  const [cam, setCam] = useState<'follow' | 'wide'>('follow');
  const [style, setStyle] = useState<MatchStyle>(() => getMatchStyle());
  const [subOpen, setSubOpen] = useState(false);
  const [subOut, setSubOut] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<UserMatchOutcome | null>(null);
  const [bump, setBump] = useState(0);
  const [talked, setTalked] = useState(false);
  const [legend, setLegend] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const committed = useRef(false);
  const lastScore = useRef(0);

  // Phaser game
  useEffect(() => {
    if (!ctl || mode === 'quick' || !stageRef.current) return;
    let game: { destroy: (b: boolean) => void } | null = null;
    let dead = false;
    (async () => {
      const [PM, SM] = await Promise.all([import('phaser'), import('../match/MatchScene')]);
      if (dead || !stageRef.current) return;
      const Phaser = (PM as unknown as { default: typeof import('phaser') }).default ?? PM;
      const el = stageRef.current;
      game = new Phaser.Game({
        type: Phaser.AUTO, parent: el, backgroundColor: '#1d2b53', audio: { noAudio: true },
        scale: { mode: Phaser.Scale.RESIZE, width: el.clientWidth || 800, height: el.clientHeight || 500 },
        scene: [SM.MatchScene], render: { antialias: true },
        callbacks: { preBoot: (gm) => { gm.registry.set('ctl', ctl); gm.registry.set('sponsor', g.sponsor ? { name: g.sponsor.name, icon: g.sponsor.icon } : null); } },
      });
    })();
    return () => {
      dead = true;
      game?.destroy(true);
    };
  }, [ctl, mode]);

  // stadium ambience replaces the music while a match is on screen
  useEffect(() => {
    if (!ctl || mode === 'quick') return;
    matchAmbience(true);
    return () => matchAmbience(false);
  }, [ctl, mode]);

  // HUD polling
  useEffect(() => {
    if (!ctl) return;
    const timer = setInterval(() => {
      const n = snap(ctl);
      setS(n);
      if (legend && !n.controlled) {
        setLegend(false);
        say(t('Player left the pitch — legend control ended.'));
      }
      const sc = n.score[0] + n.score[1];
      if (sc !== lastScore.current) {
        lastScore.current = sc;
        setBump((b) => b + 1);
      }
    }, 120);
    return () => clearInterval(timer);
  }, [ctl, legend, say]);

  // Keyboard control for Be a Legend
  useEffect(() => {
    if (!ctl || !legend || !s || s.phase !== 'play' || s.paused) return;
    const keys = new Set<string>();
    const apply = () => {
      const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      const y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
      ctl.move(x, y);
      ctl.sprint(keys.has('shift'));
    };
    const down = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
      if (k === 'e') ctl.press('pass');
      else if (k === ' ') ctl.press('shoot');
      keys.add(k);
      apply();
    };
    const up = (ev: KeyboardEvent) => { keys.delete(ev.key.toLowerCase()); apply(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      ctl.move(0, 0);
      ctl.sprint(false);
    };
  }, [ctl, legend, s?.phase, s?.paused]);

  // commit result once at full time
  const done = s?.phase === 'ft';
  useEffect(() => {
    if (!ctl || !fixture || !done || committed.current) return;
    committed.current = true;
    const res = ctl.engine.result();
    commit((x) => {
      setOutcome(finishUserMatch(x, fixture, res));
    });
    if (!ctl.fast) sfx.good();
    // challenge friendlies are reported to the club's owner so they can follow their team
    const ch = params.challenge as { ch: FriendChallenge } | undefined;
    if (ch?.ch && fixture.challengeCode) {
      reportChallengeResult(fixture.challengeCode, challengeResult(g, fixture, ch.ch.code, ch.ch.club))
        .catch((e) => console.warn('challenge report failed:', readable(e)));
    }
  }, [done, ctl, fixture, commit]);

  if (!ctl || !fixture || !s) {
    return (
      <div className="wrap" style={{ padding: 20 }}>
        <div className="card"><h2>{t('No match to play')}</h2><p>{t('Nothing scheduled this week.')}</p><Btn onClick={() => go('dashboard')}>{t('Back')}</Btn></div>
      </div>
    );
  }
  const e = ctl.engine;
  const [hs, as] = e.setups;
  const userSide = hs.isUser ? 0 : 1;
  const res = done ? e.result() : null;
  const ht = s.phase === 'ht';
  const clock = `${String(s.minute).padStart(2, '0')}'`;

  const exit = () => {
    if (!done && !window.confirm(t('Leave the match? Your result will not be saved.'))) return;
    go('dashboard');
  };
  const setSp = (v: number) => { ctl.speed = v; setSpeed(v); };
  const togglePause = () => { ctl.paused = !ctl.paused; setS(snap(ctl)); };

  const field = e.agents.filter((a) => a.side === userSide).sort((a, b) => a.slot - b.slot);
  const benchP = e.setups[userSide].bench;
  const hero = e.agents.find((a) => a.id === s.controlled) ?? null;

  const enableLegend = (a: typeof e.agents[number]) => {
    ctl.setControlled(a.id);
    ctl.camMode = 'follow';
    setCam('follow');
    setSp(1);
    setCur('watch');
    ctl.paused = false;
    setLegend(true);
    setPickOpen(false);
    setS(snap(ctl));
  };
  const disableLegend = () => {
    ctl.setControlled(null);
    setLegend(false);
    setS(snap(ctl));
  };

  const doSub = (inId: number) => {
    if (subOut === null) return;
    const p = P(g, inId);
    if (e.substitute(userSide as 0 | 1, subOut, p)) {
      say(`🔄 ${p.name} comes on!`);
      setSubOpen(false);
      setSubOut(null);
      ctl.paused = false;
      setS(snap(ctl));
    }
  };

  const Team = ({ i }: { i: 0 | 1 }) => {
    const st = e.setups[i];
    const c = g.clubs[st.clubId] ?? { name: st.name, icon: 0 } as typeof g.clubs[number];
    // dark text on light kits (white, yellow), white text on the rest
    const light = isLight(st.color);
    return (
      <div className="sb-team" style={{ flexDirection: i === 0 ? 'row' : 'row-reverse', background: st.color, color: light ? '#1d2b53' : '#fff' }}>
        <Logo icon={c.icon} color={st.color} color2={st.color2} size={30} />
        <span className="n" style={{ textShadow: light ? 'none' : '0 2px 0 rgba(0,0,0,.5)' }}>{st.name}</span>
      </div>
    );
  };

  return (
    <div className="match">
      <div className="match-stage" ref={stageRef}>
        <div className="scoreboard" aria-live="polite">
          <Team i={0} />
          <div className="sb-score"><b key={`a${s.score[0]}`} className={bump ? 'bump' : ''}>{s.score[0]}</b>–<b key={`b${s.score[1]}`} className={bump ? 'bump' : ''}>{s.score[1]}</b></div>
          <Team i={1} />
          <div className="sb-time">{done ? t('FT') : ht ? t('HT') : clock}</div>
        </div>
        {g.sponsor && mode !== 'quick' && (
          <div className="sponsor-strip">🤝 {t('Sponsor')}: {g.sponsor.icon} {g.sponsor.name}</div>
        )}
        <div className={legend ? 'ticker legend-ticker' : 'ticker'}>{s.feed.map((f) => <div key={f.id}>{tx(f.text)}</div>)}</div>
        {legend && hero && !done && !ht && !s.paused && (
          <div className="legend-ui">
            <div className="legend-chip">👟 <b>{hero.player.name}</b> · {Math.round(hero.energy * 100)}%</div>
            <div className="legend-pad">
              <button aria-label={t('Up')} onPointerDown={(ev) => { ev.preventDefault(); ctl.move(0, -1); }} onPointerUp={() => ctl.move(0, 0)} onPointerLeave={() => ctl.move(0, 0)} onPointerCancel={() => ctl.move(0, 0)}>▲</button>
              <button aria-label={t('Left')} onPointerDown={(ev) => { ev.preventDefault(); ctl.move(-1, 0); }} onPointerUp={() => ctl.move(0, 0)} onPointerLeave={() => ctl.move(0, 0)} onPointerCancel={() => ctl.move(0, 0)}>◀</button>
              <button aria-label={t('Down')} onPointerDown={(ev) => { ev.preventDefault(); ctl.move(0, 1); }} onPointerUp={() => ctl.move(0, 0)} onPointerLeave={() => ctl.move(0, 0)} onPointerCancel={() => ctl.move(0, 0)}>▼</button>
              <button aria-label={t('Right')} onPointerDown={(ev) => { ev.preventDefault(); ctl.move(1, 0); }} onPointerUp={() => ctl.move(0, 0)} onPointerLeave={() => ctl.move(0, 0)} onPointerCancel={() => ctl.move(0, 0)}>▶</button>
            </div>
            <div className="legend-actions">
              <button onPointerDown={(ev) => { ev.preventDefault(); ctl.press('pass'); }}>E<br /><small>{t('Pass')}</small></button>
              <button onPointerDown={(ev) => { ev.preventDefault(); ctl.press('shoot'); }}>␣<br /><small>{t('Shoot')}</small></button>
              <button onPointerDown={(ev) => { ev.preventDefault(); ctl.sprint(true); }} onPointerUp={() => ctl.sprint(false)} onPointerLeave={() => ctl.sprint(false)} onPointerCancel={() => ctl.sprint(false)}>⇧<br /><small>{t('Sprint')}</small></button>
            </div>
            <div className="legend-hint">{t('WASD / arrows · E pass · Space shoot · Shift sprint')}</div>
          </div>
        )}
        {mode === 'quick' && <div className="overlay" style={{ background: 'linear-gradient(#4cc9f0,#d8f7d0)' }} />}

        {ht && !done && (
          <div className="overlay">
            <div className="card pop" style={{ maxWidth: 520, width: '100%' }}>
              <h2 style={{ textAlign: 'center' }}>{t('⏸️ Half time: {a} – {b}', { a: s.score[0], b: s.score[1] })}</h2>
              <StatsPanel engine={e} res={e.result()} />
              <div className="row" style={{ marginTop: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                {(['pep', 'scold', 'focus'] as const).map((k) => (
                  <Btn key={k} small kind={talked ? 'ghost' : 'blue'} disabled={talked}
                    onClick={() => { e.teamTalk(userSide as 0 | 1, k); setTalked(true); setS(snap(ctl)); }}>
                    {k === 'pep' ? t('📣 Pep talk') : k === 'scold' ? t('😤 Hard talk') : t('🧠 Focus defending')}
                  </Btn>
                ))}
              </div>
              <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
                <Btn kind="blue" disabled={s.subs[userSide] <= 0} onClick={() => { setSubOpen(true); }}>{t('🔄 Substitutions ({n})', { n: s.subs[userSide] })}</Btn>
                <Btn kind="green" onClick={() => { e.resumeSecondHalf(); setS(snap(ctl)); }}>{t('▶ Second half')}</Btn>
              </div>
            </div>
          </div>
        )}

        {done && res && (
          <div className="overlay">
            <div className="card pop ft-card">
              <h2 style={{ textAlign: 'center', fontSize: 26 }}>
                {outcome?.outcome === 'win' ? t('🎉 Victory!') : outcome?.outcome === 'loss' ? t('😢 Defeat') : t('🤝 Draw')}
              </h2>
              <div className="row" style={{ justifyContent: 'center', fontSize: 30, fontWeight: 700, margin: '4px 0' }}>
                {hs.name} {res.score[0]} – {res.score[1]} {as.name}
              </div>
              {fixture.pens && <p style={{ textAlign: 'center', fontWeight: 600 }}>{t('Penalty shoot-out: {a} – {b}', { a: fixture.pens[0], b: fixture.pens[1] })}</p>}
              <div className="ft-body">
                <StatsPanel engine={e} res={res} extra={outcome && outcome.lines.map((l, i) => <div key={i} className="chip" style={{ margin: 2 }}>{tx(l)}</div>)} />
              </div>
              <div className="row" style={{ marginTop: 12, justifyContent: 'center', flexShrink: 0 }}>
                <Btn kind="green" onClick={() => go('dashboard')}>{t('Continue ➜')}</Btn>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="controls">
        <Btn small kind="ghost" onClick={exit}>{t('⬅ Exit')}</Btn>
        <FullscreenButton className="btn ghost small" />
        {mode !== 'quick' && !done && (
          <>
            <Btn small kind={legend ? 'blue' : 'ghost'} onClick={() => { ctl.paused = true; setS(snap(ctl)); setPickOpen(true); }}>
              {hero ? t('🕹️ {name}', { name: hero.player.name.split(' ')[0] }) : t('🕹️ Be a Legend')}
            </Btn>
            {legend && <Btn small kind="ghost" onClick={disableLegend}>{t('Back to manager')}</Btn>}
            <Btn small kind={s.paused ? 'green' : 'ghost'} onClick={togglePause}>{s.paused ? t('▶ Play') : t('⏸ Pause')}</Btn>
            {[1, 2, 4].map((v) => <Btn key={v} small kind={speed === v && cur === 'watch' ? 'blue' : 'ghost'} onClick={() => { setSp(v); ctl.mode = 'watch'; setCur('watch'); }}>{v}x</Btn>)}
            <Btn small kind={cur === 'highlights' ? 'blue' : 'ghost'} onClick={() => { ctl.mode = cur === 'highlights' ? 'watch' : 'highlights'; setCur(ctl.mode); }}>{t('✨ Highlights')}</Btn>
            <Btn small kind="ghost" onClick={() => { const n = cam === 'follow' ? 'wide' : 'follow'; ctl.camMode = n; setCam(n); window.dispatchEvent(new Event('resize')); }}>{cam === 'follow' ? t('🔭 Wide view') : t('🔍 Close view')}</Btn>
            <Btn small kind={style !== 'klasik' ? 'blue' : 'ghost'} title={t('Player animation style')}
              onClick={() => { const n = MATCH_STYLES[(MATCH_STYLES.indexOf(style) + 1) % MATCH_STYLES.length]; setMatchStyle(n); setStyle(n); }}>
              {t('🎨 {style}', { style: t(style === 'klasik' ? 'Classic' : style === 'realistik' ? 'Realistic' : style === 'chibi' ? 'Chibi' : 'Tactics board') })}
            </Btn>
            <Btn small kind="ghost" disabled={s.subs[userSide] <= 0} onClick={() => { ctl.paused = true; setSubOpen(true); }}>{t('🔄 Sub ({n})', { n: s.subs[userSide] })}</Btn>
            <Btn small kind="red" onClick={() => { ctl.skipToEnd(); setS(snap(ctl)); }}>{t('⏩ Skip to end')}</Btn>
          </>
        )}
        <span className="hint" style={{ marginLeft: 'auto' }}>{Math.round((e.time / MATCH_SECONDS()) * 100)}%</span>
      </div>

      {pickOpen && !done && (
        <Modal title={t('🕹️ Be a Legend')} onClose={() => { setPickOpen(false); ctl.paused = false; setS(snap(ctl)); }}>
          <p className="hint">{t('Choose the player you want to control.')} {t('WASD / arrows · E pass · Space shoot · Shift sprint')}</p>
          {field.filter((a) => a.slotPos !== 'GK').map((a) => (
            <div key={a.id} className="prow" onClick={() => enableLegend(a)}>
              <PosBadge pos={a.slotPos} /><ShirtNo p={a.player} />
              <div className="grow"><div className="nm">{a.player.name}</div><div className="sub">{t('Energy {n}%', { n: Math.round(a.energy * 100) })}</div></div>
              <OvrBadge v={a.player.ovr} />
            </div>
          ))}
          {legend && (
            <div className="row" style={{ marginTop: 10, justifyContent: 'center' }}>
              <Btn small kind="ghost" onClick={() => { disableLegend(); setPickOpen(false); }}>{t('Back to manager')}</Btn>
            </div>
          )}
        </Modal>
      )}

      {subOpen && (
        <Modal title={t('🔄 Substitution')} onClose={() => { setSubOpen(false); setSubOut(null); if (!ht) ctl.paused = false; }}>
          <p className="hint">{subOut === null ? t('1. Choose who goes off') : t('2. Choose who comes on')} · {t('{n} left', { n: s.subs[userSide] })}</p>
          {subOut === null ? (
            field.map((a) => (
              <div key={a.id} className="prow" onClick={() => setSubOut(a.slot)}>
                <PosBadge pos={a.slotPos} /><ShirtNo p={a.player} /><div className="grow"><div className="nm">{a.player.name}</div><div className="sub">{t('Energy {n}%', { n: Math.round(a.energy * 100) })}</div></div><OvrBadge v={a.player.ovr} />
              </div>
            ))
          ) : benchP.length ? (
            benchP.map((p) => (
              <div key={p.id} className="prow" onClick={() => doSub(p.id)}>
                <PosBadge pos={p.pos} /><ShirtNo p={p} /><div className="grow"><div className="nm">{p.name}</div></div><OvrBadge v={p.ovr} />
              </div>
            ))
          ) : <p>{t('No substitutes available.')}</p>}
        </Modal>
      )}
    </div>
  );
}
