/**
 * Sprite frame bounds check without a browser: a tracking canvas shim records the bbox of
 * everything buildSheet draws (per 96px frame column; design space is 64 units, so the valid
 * box inside a frame is 0..64). Reports every frame that draws outside its box, worst first.
 * Run: npx tsx scripts/sprite-bounds.ts [klasik|realistik|chibi|papan]
 */
import { ANIMS, FRAME, TOTAL_FRAMES, buildSheet, type AnimName, type Look } from '../src/match/sprites';
import type { MatchStyle } from '../src/match/styles';

// a Path2D shim: sprites.ts only adds commands and fills/strokes it through the tracked ctx
// @ts-expect-error minimal Path2D for Node
globalThis.Path2D = class {
  commands: [string, ...number[]][] = [];
  moveTo(x: number, y: number) { this.commands.push(['moveTo', x, y]); }
  lineTo(x: number, y: number) { this.commands.push(['lineTo', x, y]); }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) { this.commands.push(['quadraticCurveTo', cx, cy, x, y]); }
  closePath() {}
};
// Path2D objects are replayed by ctx.fill(path)/stroke(path) in sprites.ts; the shim ctx must accept them
const realFill = undefined as unknown; void realFill;

type M = [number, number, number, number, number, number];
const IDENT: M = [1, 0, 0, 1, 0, 0];
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

interface Box { x0: number; y0: number; x1: number; y1: number }
const boxes: (Box | null)[] = Array.from({ length: TOTAL_FRAMES }, () => null);
let CUR: { _m: M } | null = null;
const markPoint = (x: number, y: number) => {
  const col = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(x / FRAME)));
  const fx = x - col * FRAME; // x inside the frame column, in design units (valid 0..64)
  if (process.env.WHO && (y > 95) && CUR) {
    const [a, b, c2, d2, e, f] = CUR._m;
    const det = a * d2 - b * c2;
    const lx = ((x - e) * d2 - (y - f) * c2) / det, ly = ((y - f) * a - (x - e) * b) / det; // local design coords
    console.log(`over col ${col}: world ${x.toFixed(1)},${y.toFixed(1)} local (${(lx / 1.5).toFixed(1)}, ${(ly / 1.5).toFixed(1)})`);
  }
  const b = boxes[col];
  if (!b) boxes[col] = { x0: fx, y0: y, x1: fx, y1: y };
  else { b.x0 = Math.min(b.x0, fx); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, fx); b.y1 = Math.max(b.y1, y); }
};

function makeCtx() {
  const ctx = {
    canvas: { width: FRAME * TOTAL_FRAMES, height: FRAME },
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    _m: IDENT as M, _stack: [] as M[], _path: [] as [number, number][], _cur: null as [number, number] | null,
    save() { this._stack.push(this._m); },
    restore() { this._m = this._stack.pop() ?? IDENT; },
    translate(x: number, y: number) { this._m = mul(this._m, [1, 0, 0, 1, x, y]); },
    rotate(a: number) { this._m = mul(this._m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
    scale(x: number, y: number) { this._m = mul(this._m, [x, 0, 0, y, 0, 0]); },
    beginPath() { this._path = []; },
    closePath() { /* points stay */ },
    moveTo(x: number, y: number) { this._cur = apply(this._m, x, y); this._path.push(this._cur); },
    lineTo(x: number, y: number) { this._cur = apply(this._m, x, y); this._path.push(this._cur); },
    quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
      // sample the real curve; the control point alone would overestimate the bbox
      const p0 = this._cur ?? apply(this._m, x, y);
      const c2 = apply(this._m, cx, cy), p1 = apply(this._m, x, y);
      for (let i = 1; i <= 10; i++) {
        const t = i / 10, u = 1 - t;
        this._path.push([u * u * p0[0] + 2 * u * t * c2[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c2[1] + t * t * p1[1]]);
      }
      this._cur = p1;
    },
    arc(x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) {
      for (let i = 0; i <= 24; i++) { const a = a0 + ((a1 - a0) * i) / 24; this._path.push(apply(this._m, x + Math.cos(a) * r, y + Math.sin(a) * r)); }
    },
    ellipse(x: number, y: number, rx: number, ry: number, rot = 0, a0 = 0, a1 = Math.PI * 2) {
      for (let i = 0; i <= 24; i++) {
        const a = a0 + ((a1 - a0) * i) / 24;
        const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
        this._path.push(apply(this._m, x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)));
      }
    },
    roundRect(x: number, y: number, w: number, h: number) {
      for (const [px, py] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) this._path.push(apply(this._m, px, py));
    },
    rect(x: number, y: number, w: number, h: number) { this.roundRect(x, y, w, h); },
    fill(p?: { commands: [string, ...number[]][] }) { this._markAny(p); },
    stroke(p?: { commands: [string, ...number[]][] }) { this._markAny(p); },
    _markAny(p?: { commands: [string, ...number[]][] }) {
      if (p?.commands) {
        for (const [cmd, x, y, cx, cy] of p.commands) {
          if (cmd === 'moveTo' || cmd === 'lineTo') markPoint(...apply(this._m, x, y) as [number, number]);
          else if (cmd === 'quadraticCurveTo') { markPoint(...apply(this._m, x, y) as [number, number]); markPoint(...apply(this._m, cx, cy) as [number, number]); }
        }
      } else for (const [x, y] of this._path) markPoint(x, y);
    },
    clip() { /* clip can only shrink; ignored, so the estimate errs on the safe side */ },
    fillRect(x: number, y: number, w: number, h: number) { this.beginPath(); this.rect(x, y, w, h); this.fill(); },
    createLinearGradient() { return { addColorStop() {} }; },
    fillText(x: number, y: number) { this.beginPath(); this.rect(x - 6, y - 6, 12, 12); this.fill(); },
    strokeText(x: number, y: number) { this.beginPath(); this.rect(x - 6, y - 6, 12, 12); this.stroke(); },
    measureText() { return { width: 10 }; },
    setLineDash() {}, drawImage() {}, clearRect() {}, getImageData() { return { data: [] as number[] }; }, putImageData() {},
  };
  CUR = ctx;
  return ctx;
}

// @ts-expect-error a drawing-recording canvas shim, enough for sprites.ts
globalThis.document = { createElement: () => ({ width: FRAME * TOTAL_FRAMES, height: FRAME, getContext: () => makeCtx() }) };

const look: Look = { skin: 2, hair: 2, hairStyle: 1, color: '#cc2222', color2: '#ffffff', gk: false, pattern: 0 };
const style = (process.argv[2] ?? 'klasik') as MatchStyle;
buildSheet(look, style);

let col = 0;
const offenders: { anim: AnimName; i: number; over: string }[] = [];
for (const a of ANIMS) {
  for (let i = 0; i < a.frames; i++, col++) {
    const b = boxes[col];
    if (!b) continue;
    const parts: string[] = [];
    // all values are frame pixels (0..96 = the 64-unit design space × 1.5)
    if (b.x0 < 0) parts.push(`left ${b.x0.toFixed(1)}`);
    if (b.x1 > 96) parts.push(`right ${b.x1.toFixed(1)}`);
    if (b.y0 < 0) parts.push(`top ${b.y0.toFixed(1)}`);
    if (b.y1 > 96) parts.push(`bottom ${b.y1.toFixed(1)}`);
    if (parts.length) offenders.push({ anim: a.name, i, over: parts.join(', ') });
  }
}
console.log(style, offenders.length ? `${offenders.length} frame(s) draw outside the 64-unit design box:` : 'all frames fit inside the 64-unit design box');
for (const o of offenders) console.log(`  ${o.anim}#${o.i}: ${o.over}`);
