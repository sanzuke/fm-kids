import { MatchEngine, H, W, type MatchEvent } from '../game/engine';
import { crowdCheer, sfx } from '../audio';

export type MatchMode = 'watch' | 'highlights' | 'quick';
const STEP = 1 / 30;

export class MatchController {
  engine: MatchEngine;
  speed = 1;
  paused = false;
  mode: MatchMode;
  camMode: 'follow' | 'wide' = 'follow';
  private accum = 0;
  /** Fast/quick playback: keep only the final whistle, no roar or event effects. */
  fast = false;
  eventListeners = new Set<(e: MatchEvent) => void>();

  constructor(engine: MatchEngine, mode: MatchMode) {
    this.engine = engine;
    this.mode = mode;
    this.fast = mode === 'quick';
    engine.onEvent = (e) => {
      if (this.fast) {
        if (e.type === 'ft' || e.type === 'ht') sfx.whistle();
        this.eventListeners.forEach((f) => f(e));
        return;
      }
      if (e.type === 'goal') { sfx.goal(); crowdCheer(1); }
      else if (e.type === 'shot') { sfx.shot(); crowdCheer(0.3); }
      else if (e.type === 'save') { sfx.save(); crowdCheer(0.45); }
      else if (e.type === 'ht' || e.type === 'ft' || e.type === 'kickoff' || e.type === 'foul' || e.type === 'offside') sfx.whistle();
      else if (e.type === 'card' || e.type === 'injury') sfx.whistle();
      else if (e.type === 'sub' || e.type === 'talk') sfx.click();
      this.eventListeners.forEach((f) => f(e));
    };
  }

  /** Is something exciting happening? Used by highlights mode. */
  private hot() {
    const e = this.engine;
    if (e.phase === 'goal' || e.ball.shot || e.penaltyT > 0) return true;
    const b = e.ball;
    const dg = Math.min(Math.hypot(b.x - W, b.y - H / 2), Math.hypot(b.x, b.y - H / 2));
    return dg < 30;
  }

  tick(dt: number) {
    const e = this.engine;
    if (this.paused || e.phase === 'ft' || e.phase === 'ht') return;
    let mult = this.speed;
    if (this.mode === 'highlights') mult = this.hot() ? 1 : 9;
    this.accum += Math.min(dt, 0.1) * mult;
    let n = 0;
    while (this.accum >= STEP && n < 14) {
      e.step(STEP);
      this.accum -= STEP;
      n++;
      if ((e.phase as string) === 'ft' || (e.phase as string) === 'ht') break;
    }
    if (n >= 14) this.accum = 0;
  }

  skipToEnd() {
    this.fast = true;
    this.engine.runToEnd(1 / 15);
  }

  // ---- Be a Legend ----
  setControlled(id: number | null) {
    this.fast = false;
    this.mode = 'watch';
    this.speed = 1;
    this.engine.setControlled(id === null ? null : this.engine.agents.find((a) => a.id === id) ?? null);
  }
  move(x: number, y: number) {
    this.engine.input.x = x;
    this.engine.input.y = y;
  }
  press(kind: 'pass' | 'shoot') {
    this.engine.input[kind] = true;
  }
  sprint(on: boolean) {
    this.engine.input.sprint = on;
  }
}
