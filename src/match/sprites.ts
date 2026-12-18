// Frame-based cartoon player sprite sheets, generated per kit/look at runtime.
// The figure is drawn in a 64-unit design space, then scaled into a larger frame so the
// extra facial, kit and boot details stay crisp when the match camera zooms in.
// Four visual styles share the same frame layout and pose data:
//  - klasik   : the detailed cartoon figure
//  - realistik: a more proportioned 3/4-view player with depth shading
//  - chibi    : big-headed cute mini players
//  - papan    : coach's tactics-board tokens
import type { MatchStyle } from './styles';
export const FRAME = 96;
const DESIGN = 64;
const D = FRAME / DESIGN;
const OUTLINE = '#1d2b53';

export const SKINS = ['#ffdbb4', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21'];
export const HAIRS = ['#2b1b0e', '#5a3825', '#b5651d', '#e8c547', '#1a1a1a', '#d94f4f', '#8a8a8a'];

export type AnimName = 'idle' | 'run' | 'walk' | 'kick' | 'shoot' | 'tackle' | 'celebrate' | 'dive';
export const ANIMS: { name: AnimName; frames: number; fps: number; loop: boolean }[] = [
  { name: 'idle', frames: 2, fps: 2.5, loop: true },
  { name: 'run', frames: 6, fps: 12, loop: true },
  { name: 'walk', frames: 4, fps: 7, loop: true },
  { name: 'kick', frames: 3, fps: 14, loop: false },
  { name: 'shoot', frames: 4, fps: 12, loop: false },
  { name: 'tackle', frames: 3, fps: 9, loop: false },
  { name: 'celebrate', frames: 4, fps: 8, loop: true },
  { name: 'dive', frames: 3, fps: 9, loop: false },
];
export const TOTAL_FRAMES = ANIMS.reduce((s, a) => s + a.frames, 0);
export const animStart = (name: AnimName) => {
  let n = 0;
  for (const a of ANIMS) {
    if (a.name === name) return n;
    n += a.frames;
  }
  return 0;
};

interface Pose {
  bob: number;
  lean: number;
  lLeg: number;
  rLeg: number;
  lBend: number;
  rBend: number;
  lArm: number;
  rArm: number;
  dy?: number;
  dx?: number;
  armLen?: number;
  open?: boolean;
  eyes?: 'open' | 'closed' | 'happy';
}

/** The pose params of one frame; exported so tooling can check that every frame fits its box. */
export function poseFor(name: AnimName, i: number, n: number): Pose {
  const t = i / n;
  const ph = t * Math.PI * 2;
  switch (name) {
    case 'idle':
      return { bob: Math.sin(ph) * 0.9, lean: 0.02, lLeg: 0.08, rLeg: -0.08, lBend: 0, rBend: 0, lArm: 0.12 + Math.sin(ph) * 0.05, rArm: -0.12, eyes: 'open' };
    case 'run':
      return {
        bob: -Math.abs(Math.sin(ph)) * 1.6, lean: 0.2,
        lLeg: Math.sin(ph) * 1.05, rLeg: -Math.sin(ph) * 1.05,
        lBend: 0.25 + 1.0 * Math.max(0, Math.sin(ph + 1.4)), rBend: 0.25 + 1.0 * Math.max(0, -Math.sin(ph + 1.4)),
        lArm: -Math.sin(ph) * 1.2, rArm: Math.sin(ph) * 1.2,
        open: Math.sin(ph) > 0.55, eyes: 'open',
      };
    case 'walk':
      return {
        bob: -Math.abs(Math.sin(ph)) * 0.8, lean: 0.05,
        lLeg: Math.sin(ph) * 0.55, rLeg: -Math.sin(ph) * 0.55, lBend: 0.1 + 0.4 * Math.max(0, Math.sin(ph + 1.4)), rBend: 0.1 + 0.4 * Math.max(0, -Math.sin(ph + 1.4)),
        lArm: -Math.sin(ph) * 0.5, rArm: Math.sin(ph) * 0.5,
        eyes: 'open',
      };
    case 'kick': {
      const k = [{ r: -0.9, b: 1.3, l: 0.0 }, { r: 0.9, b: 0.3, l: 0.05 }, { r: 1.5, b: 0.0, l: 0.1 }][i];
      return { bob: 0, lean: i === 2 ? -0.05 : 0.08, lLeg: k.l, rLeg: k.r, lBend: 0.2, rBend: k.b, lArm: i === 1 ? -0.9 : 0.8, rArm: i === 1 ? 0.9 : -0.6, open: i === 2, eyes: 'open' };
    }
    case 'shoot': {
      const k = [
        { r: -1.25, b: 1.7, lean: -0.12, bob: 0, la: 1.1, ra: -1.0 },
        { r: 1.2, b: 0.2, lean: 0.06, bob: -1, la: 1.3, ra: -0.9 },
        { r: 1.95, b: 0.0, lean: 0.22, bob: -1.5, la: 1.5, ra: -1.2 },
        { r: 0.7, b: 0.4, lean: 0.14, bob: 0, la: 0.7, ra: -0.5 },
      ][i];
      return { bob: k.bob, lean: k.lean, lLeg: 0.1, rLeg: k.r, lBend: 0.3, rBend: k.b, lArm: k.la, rArm: k.ra, open: true, eyes: 'open' };
    }
    case 'tackle': {
      // kept inside the frame: the folded back leg and the drop are tuned so the slide
      // stays inside the 64-unit design box (checked by scripts/sprite-bounds.ts)
      const lean = [-0.6, -1.1, -1.25][i];
      return { bob: 0, lean, dy: [1, 4, 6][i], lLeg: -1.0, rLeg: 1.55, lBend: 1.8, rBend: 0.0, lArm: -2.0, rArm: 2.2, open: true, eyes: 'closed' };
    }
    case 'celebrate':
      // arms out wide and slightly up so the big head does not hide them; the hop stays
      // small so the hair crown keeps its headroom inside the frame
      return {
        bob: -Math.abs(Math.sin(ph / 2 + 0.3)) * 3.2, lean: -0.05, dy: 3, lLeg: 0.5, rLeg: -0.5, lBend: 0.5, rBend: 0.5,
        lArm: i % 2 === 0 ? -1.9 : -2.02, rArm: i % 2 === 0 ? 2.02 : 1.9, armLen: 1.55, open: true, eyes: 'happy',
      };
    case 'dive':
      // shifted left so the horizontal dive (head first) fits inside the frame
      return { bob: 0, lean: 1.42, dx: -11.2, dy: [-2, -6, -4][i], lLeg: 0.25 + i * 0.05, rLeg: -0.1, lBend: 0.3, rBend: 0.3, lArm: 3.0, rArm: 2.8, open: true, eyes: 'open' };
  }
}

export interface Look {
  skin: number;
  hair: number;
  hairStyle: number;
  color: string;
  color2: string;
  gk: boolean;
  /** kit pattern: 0 solid, 1 vertical stripes, 2 hoops, 3 halves */
  pattern?: number;
  /** the team captain wears a bright armband on the near arm */
  captain?: boolean;
  /** shirt number, printed in the centre of tactics-board tokens */
  num?: number;
}
export const lookKey = (l: Look) =>
  `p${l.skin}${l.hair}${l.hairStyle}${l.gk ? 'g' : ''}${l.color}${l.color2}${l.pattern ?? 0}${l.captain ? 'c' : ''}`.replace(/#/g, '');

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function limb(c: CanvasRenderingContext2D, x: number, y: number, ang: number, len: number, w: number, col: string, outline = true) {
  const ex = x + Math.sin(ang) * len;
  const ey = y + Math.cos(ang) * len;
  c.lineCap = 'round';
  if (outline) {
    c.strokeStyle = rgba(OUTLINE, 0.5);
    c.lineWidth = w + 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
  }
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(ex, ey);
  c.stroke();
  return [ex, ey] as const;
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, outline = true) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  if (outline) {
    c.strokeStyle = rgba(OUTLINE, 0.5);
    c.lineWidth = 1;
    c.stroke();
  }
}

function drawBoot(c: CanvasRenderingContext2D, x: number, y: number, ang: number, look: Look, back: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(-ang * 0.32);
  // sole and studs
  c.fillStyle = '#141a2b';
  c.beginPath();
  c.roundRect(-2.6, 1.4, 11.2, 2.8, 1.4);
  c.fill();
  for (const sx of [-1.2, 2.4, 6.0]) {
    c.beginPath();
    c.arc(sx, 4.1, 0.75, 0, Math.PI * 2);
    c.fill();
  }
  // upper
  c.fillStyle = back ? '#1f2430' : '#2b3040';
  c.beginPath();
  c.moveTo(-2.4, -2.4);
  c.quadraticCurveTo(1.5, -3.4, 6.2, -2.4);
  c.quadraticCurveTo(8.8, -1.9, 8.8, 0.2);
  c.lineTo(8.6, 1.6);
  c.lineTo(-2.4, 1.6);
  c.closePath();
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.6);
  c.lineWidth = 1;
  c.stroke();
  // toe cap in the club colour
  c.fillStyle = back ? shade(look.color, -35) : look.color;
  c.beginPath();
  c.ellipse(6.1, -0.4, 2.3, 1.7, -0.15, 0, Math.PI * 2);
  c.fill();
  // laces
  c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.lineWidth = 0.8;
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(0.2 + i * 1.5, -2.3);
    c.lineTo(1.0 + i * 1.5, -0.7);
    c.stroke();
  }
  c.restore();
}

function drawLeg(c: CanvasRenderingContext2D, ang: number, bend: number, look: Look, back: boolean, hipX: number) {
  const shorts = look.gk ? '#222b45' : look.color2;
  const sock = look.gk ? '#222b45' : look.color;
  const skin = shade(SKINS[look.skin], back ? -28 : 0);
  const shortsCol = back ? shade(shorts, -30) : shorts;
  const sockCol = back ? shade(sock, -32) : sock;
  const band = look.gk ? '#ffd23f' : look.color2;
  // hip to mid-thigh (shorts leg)
  const [mx, my] = limb(c, hipX, 0, ang, 4.4, 7.2, shortsCol);
  limb(c, mx, my, ang, 1.0, 7.4, back ? shade(shorts, -45) : shade(shorts, -18), false);
  // exposed lower thigh
  const [kx, ky] = limb(c, mx, my, ang, 2.8, 5.8, skin);
  dot(c, kx, ky, 2.9, skin, false);
  // knee to ankle (sock)
  const a2 = ang - bend;
  const [ax, ay] = limb(c, kx, ky, a2, 7.4, 5.2, sockCol);
  // sock top band and a small shin highlight
  limb(c, kx, ky, a2, 1.3, 5.6, back ? shade(band, -30) : band, false);
  c.strokeStyle = back ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.4)';
  c.lineWidth = 0.9;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(kx + Math.cos(a2) * 1.5, ky - Math.sin(a2) * 1.5 + 1.6);
  c.lineTo(ax + Math.cos(a2) * 1.5, ay - Math.sin(a2) * 1.5 - 1.2);
  c.stroke();
  drawBoot(c, ax, ay, a2, look, back);
  // shorts side stripe on the outer side of the leg
  const side = back ? -1 : 1;
  const px = Math.cos(ang) * 3.0 * side;
  const py = -Math.sin(ang) * 3.0 * side;
  c.strokeStyle = back ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.6)';
  c.lineWidth = 1.1;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(hipX + px, py - 1);
  c.lineTo(mx + px, my + py);
  c.stroke();
}

function drawHand(c: CanvasRenderingContext2D, x: number, y: number, ang: number, skin: string) {
  dot(c, x, y, 2.5, skin);
  dot(c, x + Math.sin(ang + 0.9) * 1.7, y + Math.cos(ang + 0.9) * 1.7, 1.2, skin, false);
}

function drawGlove(c: CanvasRenderingContext2D, x: number, y: number, ang: number, look: Look, back: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(-ang * 0.2);
  c.fillStyle = back ? '#d7dde8' : '#f4f7fb';
  c.beginPath();
  c.roundRect(-2.9, -2.8, 5.8, 5.6, 2.6);
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.55);
  c.lineWidth = 1;
  c.stroke();
  // cuff in the goalkeeper's second colour
  c.fillStyle = back ? shade(look.color2, -30) : look.color2;
  c.beginPath();
  c.roundRect(-3.0, 1.3, 6.0, 1.5, 0.7);
  c.fill();
  // fingers
  c.strokeStyle = rgba(OUTLINE, 0.4);
  c.lineWidth = 0.7;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-1.2 + i * 1.2, -2.2);
    c.lineTo(-1.2 + i * 1.2, 1.0);
    c.stroke();
  }
  // thumb
  c.fillStyle = back ? '#d7dde8' : '#f4f7fb';
  c.beginPath();
  c.arc(2.4, -0.2, 1.1, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.5);
  c.stroke();
  c.restore();
}

function drawArm(c: CanvasRenderingContext2D, ang: number, look: Look, back: boolean, captain = false, len = 1) {
  const skin = shade(SKINS[look.skin], back ? -28 : 0);
  const sleeve = back ? shade(look.color, -32) : look.color;
  const cuff = look.gk ? shade(look.color, -18) : back ? shade(look.color2, -30) : look.color2;
  const bend = 0.32;
  const a2 = ang + bend;
  // the near arm hangs at the side of the torso; the far arm is mostly hidden behind it
  const sx = back ? -2.6 : 4.4;
  const [ex, ey] = limb(c, sx, -12, ang, 4.8 * len, 5.8, sleeve);
  // sleeve cuff
  limb(c, ex, ey, ang, 1.1 * len, 6.2, cuff, false);
  if (captain) {
    const ax = sx + Math.sin(ang) * 2.3 * len;
    const ay = -12 + Math.cos(ang) * 2.3 * len;
    const bx = sx + Math.sin(ang) * 3.9 * len;
    const by = -12 + Math.cos(ang) * 3.9 * len;
    c.lineCap = 'round';
    c.strokeStyle = rgba(OUTLINE, 0.55);
    c.lineWidth = 6.8;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 5.8;
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
  }
  if (look.gk) {
    const [hx, hy] = limb(c, ex, ey, a2, 5.2 * len, 5.0, back ? shade(look.color, -38) : shade(look.color, -8));
    drawGlove(c, hx, hy, a2, look, back);
  } else {
    const [hx, hy] = limb(c, ex, ey, a2, 5.2 * len, 4.2, skin);
    drawHand(c, hx, hy, a2, skin);
  }
}

function drawCrest(c: CanvasRenderingContext2D, x: number, y: number, look: Look) {
  c.save();
  c.translate(x, y);
  c.fillStyle = look.gk ? '#ffd23f' : look.color2;
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-1.8, -2.2);
  c.lineTo(1.8, -2.2);
  c.lineTo(1.6, 0.3);
  c.quadraticCurveTo(0, 2.2, -1.6, 0.3);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = look.gk ? '#222b45' : look.color;
  c.beginPath();
  c.arc(0, -0.2, 0.7, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawShorts(c: CanvasRenderingContext2D, look: Look) {
  const shorts = look.gk ? '#222b45' : look.color2;
  const trim = look.gk ? '#ffd23f' : look.color;
  c.fillStyle = shorts;
  c.beginPath();
  c.roundRect(-6.8, -0.8, 13.6, 6.8, 2.6);
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.5);
  c.lineWidth = 1;
  c.stroke();
  // waistband
  c.fillStyle = look.gk ? '#1a2138' : shade(look.color2, -18);
  c.fillRect(-6.8, -0.8, 13.6, 1.8);
  // drawstring
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = 0.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-1.2, 0.2);
  c.lineTo(0, 1.4);
  c.lineTo(1.2, 0.2);
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(-1.2, 0.2, 0.5, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(1.2, 0.2, 0.5, 0, Math.PI * 2);
  c.fill();
  // side stripes
  c.strokeStyle = trim;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-6.4, 0.2);
  c.lineTo(-6.0, 5.4);
  c.stroke();
  c.beginPath();
  c.moveTo(6.4, 0.2);
  c.lineTo(6.0, 5.4);
  c.stroke();
  // hem
  c.strokeStyle = rgba(OUTLINE, 0.35);
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(-5.8, 5.2);
  c.quadraticCurveTo(0, 6.4, 5.8, 5.2);
  c.stroke();
}

function drawHead(c: CanvasRenderingContext2D, look: Look, open: boolean, eyes: 'open' | 'closed' | 'happy') {
  const skin = SKINS[look.skin];
  const skinShade = shade(skin, -22);
  const hair = HAIRS[look.hair];
  const hairLight = shade(hair, 22);
  const hairDark = shade(hair, -25);
  const cx = 1.5;
  const cy = -27;
  const r = 12.3;

  // hair behind the head
  c.fillStyle = hairDark;
  if (look.hairStyle === 2) {
    c.beginPath();
    c.arc(cx - 1, cy - 1, r + 2.4, 0, Math.PI * 2);
    c.fill();
    for (const [dx, dy, rr] of [[-8, -8, 5], [-10, 1, 5], [6, -10, 5], [9, -2, 4]] as const) {
      c.beginPath();
      c.arc(cx + dx, cy + dy, rr, 0, Math.PI * 2);
      c.fill();
    }
  } else if (look.hairStyle === 3) {
    c.beginPath();
    c.ellipse(cx - 7, cy + 4, 6.2, 9.2, 0.2, 0, Math.PI * 2);
    c.fill();
  } else {
    c.beginPath();
    c.arc(cx - 1.5, cy, r + 1.2, Math.PI * 0.55, Math.PI * 1.55);
    c.fill();
  }

  // ear
  c.fillStyle = skinShade;
  c.beginPath();
  c.arc(cx - 9.8, cy + 2.2, 2.9, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.45);
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = shade(skin, -35);
  c.lineWidth = 0.9;
  c.beginPath();
  c.arc(cx - 9.6, cy + 2.2, 1.5, -0.8, 1.2);
  c.stroke();

  // face
  c.fillStyle = skin;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.clip();
  // side shading and a soft forehead highlight
  c.fillStyle = rgba(skinShade, 0.35);
  c.beginPath();
  c.arc(cx - 5.5, cy + 1, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath();
  c.ellipse(cx + 3.5, cy - 6.5, 5.5, 3.2, -0.4, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = rgba(OUTLINE, 0.5);
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();

  // sideburn
  c.strokeStyle = hairDark;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(cx - 7.9, cy - 2.8);
  c.lineTo(cx - 7.3, cy + 1.4);
  c.stroke();

  // hair on top
  c.fillStyle = hair;
  c.beginPath();
  if (look.hairStyle === 1) {
    c.moveTo(cx - r - 0.5, cy - 1);
    c.quadraticCurveTo(cx - r, cy - r - 1.4, cx - 2, cy - r - 1.5);
    c.quadraticCurveTo(cx + 5, cy - r - 1, cx + r + 0.5, cy - 5);
    c.lineTo(cx + 8, cy - 10);
    c.lineTo(cx + 5.5, cy - 15.5);
    c.lineTo(cx + 2, cy - 10.5);
    c.lineTo(cx - 1.5, cy - 17);
    c.lineTo(cx - 4.5, cy - 10.5);
    c.lineTo(cx - 8.5, cy - 15);
    c.lineTo(cx - 10.5, cy - 7);
  } else if (look.hairStyle === 2) {
    c.arc(cx - 1, cy - 2, r + 2.2, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(cx + 9, cy - 6);
    c.quadraticCurveTo(cx + 1, cy - 9.5, cx - 10, cy - 5);
  } else if (look.hairStyle === 3) {
    c.arc(cx - 1, cy - 2, r + 0.8, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(cx + 8.5, cy - 5);
    c.quadraticCurveTo(cx + 1, cy - 9, cx - 9.5, cy - 4);
  } else {
    c.arc(cx - 1, cy - 1.5, r + 0.8, Math.PI * 1.0, Math.PI * 2.0);
    c.lineTo(cx + 8, cy - 6);
    c.quadraticCurveTo(cx + 2, cy - 9.5, cx - 8.5, cy - 4.5);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = rgba(hairLight, 0.75);
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(cx - 1, cy - 3, r - 1.5, Math.PI * 1.15, Math.PI * 1.55);
  c.stroke();
  if (look.hairStyle === 3) {
    c.fillStyle = hairDark;
    c.beginPath();
    c.arc(cx - 9, cy - 7, 4.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = hair;
    c.beginPath();
    c.arc(cx - 9, cy - 7, 3.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = look.color2;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(cx - 9, cy - 6, 3.4, -0.4, 0.8);
    c.stroke();
  }

  // eyebrow
  c.strokeStyle = hairDark;
  c.lineWidth = 1.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(cx + 2.8, cy - 7.2);
  c.quadraticCurveTo(cx + 5.2, cy - 8.2, cx + 7.8, cy - 6.6);
  c.stroke();

  // eye
  if (eyes === 'happy') {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(cx + 5.5, cy + 0.2, 3.2, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
  } else if (eyes === 'closed') {
    c.strokeStyle = OUTLINE;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(cx + 5.5, cy + 0.2, 3.0, Math.PI * 0.15, Math.PI * 0.85);
    c.stroke();
  } else {
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(cx + 5.4, cy - 0.2, 3.5, 4.3, -0.08, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = rgba(OUTLINE, 0.35);
    c.lineWidth = 0.8;
    c.stroke();
    c.fillStyle = '#4a2c17';
    c.beginPath();
    c.arc(cx + 6.6, cy + 0.1, 2.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = OUTLINE;
    c.beginPath();
    c.arc(cx + 6.8, cy + 0.2, 1.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(cx + 7.2, cy - 0.7, 0.8, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(cx + 6.0, cy + 0.9, 0.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = rgba(OUTLINE, 0.75);
    c.lineWidth = 1.1;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(cx + 5.4, cy - 0.2, 3.5, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
  }

  // nose
  c.fillStyle = shade(skin, -12);
  c.beginPath();
  c.ellipse(cx + 10.2, cy + 2.4, 1.7, 1.3, 0.2, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.3);
  c.lineWidth = 0.7;
  c.beginPath();
  c.arc(cx + 10.5, cy + 2.8, 0.9, 0.1, Math.PI * 0.9);
  c.stroke();

  // cheek
  c.fillStyle = 'rgba(255,107,107,0.28)';
  c.beginPath();
  c.ellipse(cx + 2.8, cy + 5.2, 2.9, 2.0, 0.1, 0, Math.PI * 2);
  c.fill();

  // mouth
  c.lineCap = 'round';
  if (open) {
    c.fillStyle = '#7a2e2e';
    c.beginPath();
    c.ellipse(cx + 7.0, cy + 7.4, 3.1, 2.7, 0.08, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e06b6b';
    c.beginPath();
    c.ellipse(cx + 7.0, cy + 8.4, 1.9, 1.1, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.roundRect(cx + 4.8, cy + 5.8, 4.4, 1.0, 0.5);
    c.fill();
    c.strokeStyle = '#5a1f1f';
    c.lineWidth = 0.8;
    c.beginPath();
    c.ellipse(cx + 7.0, cy + 7.4, 3.1, 2.7, 0.08, 0, Math.PI * 2);
    c.stroke();
  } else {
    c.strokeStyle = '#7a2e2e';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(cx + 4.2, cy + 6.2);
    c.quadraticCurveTo(cx + 7.0, cy + 7.8, cx + 9.4, cy + 5.8);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(cx + 5.2, cy + 7.2);
    c.quadraticCurveTo(cx + 7.0, cy + 8.1, cx + 8.6, cy + 6.9);
    c.stroke();
  }

  // chin shadow
  c.strokeStyle = 'rgba(29,43,83,0.18)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(cx, cy + 1, r - 1.5, Math.PI * 0.25, Math.PI * 0.75);
  c.stroke();
}

function drawFigure(c: CanvasRenderingContext2D, p: Pose, look: Look) {
  c.save();
  c.translate(DESIGN / 2 - 1 + (p.dx ?? 0), 43 + p.bob + (p.dy ?? 0));
  c.rotate(p.lean);
  drawArm(c, p.lArm, look, true, false, p.armLen);
  drawLeg(c, p.lLeg, p.lBend, look, true, -2.2);
  // torso
  const torso = new Path2D();
  torso.moveTo(-7.6, -15.5);
  torso.quadraticCurveTo(-8.6, -12.5, -7.6, -8.5);
  torso.lineTo(-5.8, 2.0);
  torso.quadraticCurveTo(0, 3.6, 5.8, 2.0);
  torso.lineTo(7.6, -8.5);
  torso.quadraticCurveTo(8.6, -12.5, 7.6, -15.5);
  torso.quadraticCurveTo(0, -17.2, -7.6, -15.5);
  torso.closePath();
  c.fillStyle = look.color;
  c.fill(torso);
  const pat = look.pattern ?? 0;
  c.save();
  c.clip(torso);
  if (pat === 1) {
    c.fillStyle = look.color2;
    for (let x = -7.8; x < 8; x += 4.8) c.fillRect(x, -17.5, 2.4, 21);
  } else if (pat === 2) {
    c.fillStyle = look.color2;
    c.fillRect(-8, -15.4, 16, 3.6);
    c.fillRect(-8, -8.4, 16, 3.6);
    c.fillRect(-8, -1.4, 16, 1.4);
  } else if (pat === 3) {
    c.fillStyle = look.color2;
    c.fillRect(-8, -17, 8, 21);
  }
  // side shading and a shoulder highlight
  c.fillStyle = 'rgba(29,43,83,0.12)';
  c.fillRect(-8, -17, 3.6, 21);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.beginPath();
  c.ellipse(4.5, -13.5, 3.2, 1.6, -0.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = rgba(OUTLINE, 0.55);
  c.lineWidth = 1.1;
  c.stroke(torso);
  // collar
  c.fillStyle = look.gk ? '#222b45' : look.color2;
  c.beginPath();
  c.moveTo(-5.2, -15.2);
  c.quadraticCurveTo(0, -12.0, 5.2, -15.2);
  c.quadraticCurveTo(0, -14.0, -5.2, -15.2);
  c.closePath();
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.4);
  c.lineWidth = 0.8;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.5)';
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(-4.6, -14.8);
  c.quadraticCurveTo(0, -12.1, 4.6, -14.8);
  c.stroke();
  if (pat === 0) {
    c.fillStyle = look.color2;
    c.fillRect(-7.2, -9.2, 14.4, 2.4);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(-7.2, -6.8);
    c.lineTo(7.2, -6.8);
    c.stroke();
  }
  drawCrest(c, -1.5, -10.5, look);
  // hem
  c.strokeStyle = 'rgba(29,43,83,0.3)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-5.8, 1.4);
  c.quadraticCurveTo(0, 3.0, 5.8, 1.4);
  c.stroke();
  drawShorts(c, look);
  drawLeg(c, p.rLeg, p.rBend, look, false, 2.2);
  drawArm(c, p.rArm, look, false, !!look.captain, p.armLen);
  drawHead(c, look, !!p.open, p.eyes ?? 'open');
  c.restore();
}

/** Big-headed cute mini player. Same poses and frame layout as the classic style. */
function drawFigureChibi(c: CanvasRenderingContext2D, p: Pose, look: Look) {
  const skin = SKINS[look.skin];
  const hair = HAIRS[look.hair];
  const kit = look.color;
  const kit2 = look.gk ? '#ffd23f' : look.color2;
  const shorts = look.gk ? '#222b45' : look.color2;
  const sock = look.gk ? '#222b45' : look.color;
  const o = rgba(OUTLINE, 0.55);
  const st = (w = 1.2) => { c.strokeStyle = o; c.lineWidth = w; };
  c.save();
  // chibi heads are huge: the figure sits lower so the hair keeps its headroom
  c.translate(DESIGN / 2 - 1 + (p.dx ?? 0), 47 + p.bob * 1.5 + (p.dy ?? 0));
  c.rotate(p.lean * 0.6);
  // legs: stubby lines with simple boots
  for (const [side, ang, bend, back] of [[-1, p.lLeg, p.lBend, true], [1, p.rLeg, p.rBend, false]] as const) {
    const hx = 3.2 * side;
    const kx = hx + Math.sin(ang) * 4.5;
    const ky = -1 + Math.cos(ang) * 4.5;
    const ax = kx + Math.sin(ang - bend) * 4.5;
    const ay = ky + Math.cos(ang - bend) * 4.5;
    c.strokeStyle = back ? shade(shorts, -25) : shorts;
    c.lineWidth = 6.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx, -1); c.lineTo(kx, ky); c.stroke();
    c.strokeStyle = back ? shade(sock, -28) : sock;
    c.lineWidth = 5.4;
    c.beginPath(); c.moveTo(kx, ky); c.lineTo(ax, ay); c.stroke();
    // boot
    st(1);
    c.fillStyle = back ? '#1f2430' : '#2b3040';
    c.beginPath(); c.ellipse(ax + 2.2, ay + 0.6, 3.6, 2.0, -ang * 0.3, 0, Math.PI * 2); c.fill();
    c.stroke();
  }
  // arms behind
  for (const [side, ang] of [[-1, p.lArm], [1, p.rArm]] as const) {
    const sx = 6.0 * side;
    const ex = sx + Math.sin(ang) * 6.5 * (p.armLen ?? 1);
    const ey = -10 + Math.cos(ang) * 6.5 * (p.armLen ?? 1);
    c.strokeStyle = side < 0 ? shade(kit, -30) : kit;
    c.lineWidth = 4.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx, -10); c.lineTo(ex, ey); c.stroke();
    if (look.captain && side > 0) {
      c.strokeStyle = '#ffd23f'; c.lineWidth = 5.2;
      const bx = sx + Math.sin(ang) * 2.4, by = -10 + Math.cos(ang) * 2.4;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(sx + Math.sin(ang) * 4.0, -10 + Math.cos(ang) * 4.0); c.stroke();
    }
    dot(c, ex, ey, 2.1, side < 0 ? shade(skin, -26) : look.gk ? '#f4f7fb' : skin);
  }
  // torso
  c.fillStyle = kit;
  c.beginPath(); c.roundRect(-6.6, -14.5, 13.2, 13.5, 4.5); c.fill();
  c.save();
  c.beginPath(); c.roundRect(-6.6, -14.5, 13.2, 13.5, 4.5); c.clip();
  const pat = look.pattern ?? 0;
  if (pat === 1 || pat === 3) {
    c.fillStyle = kit2;
    for (let x = -5.4; x < 7; x += 5.2) c.fillRect(x, -15, 2.6, 15);
  } else if (pat === 2) {
    c.fillStyle = kit2;
    c.fillRect(-7, -11.5, 14, 2.8); c.fillRect(-7, -5.5, 14, 2.8);
  }
  c.fillStyle = 'rgba(255,255,255,0.14)';
  c.beginPath(); c.ellipse(-2.4, -11, 3.0, 2.2, 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  st();
  c.beginPath(); c.roundRect(-6.6, -14.5, 13.2, 13.5, 4.5); c.stroke();
  // shorts
  c.fillStyle = shorts;
  c.beginPath(); c.roundRect(-5.8, -2.6, 11.6, 5.4, 2.4); c.fill();
  st(1);
  c.beginPath(); c.roundRect(-5.8, -2.6, 11.6, 5.4, 2.4); c.stroke();
  // big head
  const cy = -27;
  const r = 13.5;
  c.fillStyle = hair;
  c.beginPath(); c.arc(0.5, cy - 1.5, r + 1.4, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  if (look.hairStyle === 2) { c.beginPath(); c.arc(-4, cy - 6, 4.2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(6, cy - 5, 4.2, 0, Math.PI * 2); c.fill(); }
  if (look.hairStyle === 3) { c.beginPath(); c.ellipse(-8, cy + 4, 4.2, 6.5, 0.25, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = skin;
  c.beginPath(); c.arc(0.5, cy, r, 0, Math.PI * 2); c.fill();
  st(1.3);
  c.beginPath(); c.arc(0.5, cy, r, 0, Math.PI * 2); c.stroke();
  c.fillStyle = hair;
  c.beginPath(); c.arc(0.5, cy - 2.5, r, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
  // face: dot eyes + smile + blush
  const eye = p.eyes ?? 'open';
  if (eye === 'happy') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1.4; c.lineCap = 'round';
    for (const ex of [-3.2, 4.2]) { c.beginPath(); c.arc(ex, cy + 1, 2.1, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  } else if (eye === 'closed') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1.4; c.lineCap = 'round';
    for (const ex of [-3.2, 4.2]) { c.beginPath(); c.arc(ex, cy + 1, 2.1, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
  } else {
    c.fillStyle = OUTLINE;
    c.beginPath(); c.arc(-3.0, cy + 1, 1.7, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(4.4, cy + 1, 1.7, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(-2.4, cy + 0.3, 0.6, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(5.0, cy + 0.3, 0.6, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = 'rgba(255,107,107,0.3)';
  c.beginPath(); c.ellipse(-5.5, cy + 5.5, 2.3, 1.5, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(6.8, cy + 5.5, 2.3, 1.5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#7a2e2e'; c.lineWidth = 1.4; c.lineCap = 'round';
  if (p.open) {
    c.fillStyle = '#7a2e2e';
    c.beginPath(); c.ellipse(0.8, cy + 7.4, 2.3, 2.0, 0, 0, Math.PI * 2); c.fill();
  } else {
    c.beginPath(); c.arc(0.8, cy + 5.6, 3.0, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  }
  c.restore();
}

/** Coach's tactics-board token. Flat circle, shirt number, facing notch. */
function drawToken(c: CanvasRenderingContext2D, p: Pose, look: Look, anim: AnimName, i: number) {
  const bob = Math.sin(i * 1.4) * 0.8;
  c.save();
  c.translate(DESIGN / 2 - 1 + (p.dx ?? 0), 34 + (p.dy ?? 0) * 0.5 + bob);
  let sx = 1; let sy = 1; let rot = 0;
  if (anim === 'run' || anim === 'walk') { sx = 1 + Math.abs(Math.sin(i)) * 0.06; sy = 2 - sx; }
  if (anim === 'kick' || anim === 'shoot') { const pu = i * 0.05; sx = 1 + pu; sy = 1 - pu * 0.5; }
  if (anim === 'tackle') { sy = 0.72; sx = 1.18; rot = i * 0.06; }
  if (anim === 'celebrate') { sx = sy = 1 + Math.sin(i * 1.57) * 0.07; }
  if (anim === 'dive') { rot = i * 0.2; sx = 1.25; sy = 0.8; }
  c.rotate(rot); c.scale(sx, sy);
  const r = 17;
  // drop base
  c.fillStyle = 'rgba(29,43,83,0.25)';
  c.beginPath(); c.ellipse(0, 6, r * 0.95, 5.5, 0, 0, Math.PI * 2); c.fill();
  // token body
  c.fillStyle = look.color;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  const pat = look.pattern ?? 0;
  if (pat === 1 || pat === 3) {
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip();
    c.fillStyle = look.color2;
    for (let x = -r; x < r; x += 7) c.fillRect(x, -r, 3.4, r * 2);
    c.restore();
  } else if (pat === 2) {
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip();
    c.fillStyle = look.color2;
    c.fillRect(-r, -6, r * 2, 4); c.fillRect(-r, 4, r * 2, 4);
    c.restore();
  }
  c.strokeStyle = look.gk ? '#ffd23f' : '#ffffff';
  c.lineWidth = look.gk ? 3.4 : 2.6;
  c.beginPath(); c.arc(0, 0, r - 1, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = rgba(OUTLINE, 0.6); c.lineWidth = 1.4;
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  // facing notch
  c.fillStyle = look.gk ? '#ffd23f' : '#ffffff';
  c.beginPath();
  c.moveTo(r - 1, 0);
  c.lineTo(r - 6.5, -4.5);
  c.lineTo(r - 6.5, 4.5);
  c.closePath();
  c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.5); c.lineWidth = 1;
  c.stroke();
  // shirt number
  if (look.num !== undefined) {
    c.fillStyle = '#fff';
    c.font = `bold 15px Fredoka, Trebuchet MS, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeStyle = rgba(OUTLINE, 0.85); c.lineWidth = 3;
    c.strokeText(String(look.num), 0, 1);
    c.fillText(String(look.num), 0, 1);
  }
  if (look.captain) {
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.arc(-r + 4, -r + 5, 3.2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = rgba(OUTLINE, 0.6); c.lineWidth = 1; c.stroke();
  }
  c.restore();
}

/** A more proportioned 3/4-view player with depth shading and natural anatomy. */
function drawFigureReal(c: CanvasRenderingContext2D, p: Pose, look: Look, anim: AnimName, _i: number) {
  const skin = SKINS[look.skin];
  const skinDark = shade(skin, -30);
  const skinLight = shade(skin, 16);
  const hair = HAIRS[look.hair];
  const hairDark = shade(hair, -26);
  const hairLight = shade(hair, 22);
  const kit = look.color;
  const kit2 = look.gk ? '#ffd23f' : look.color2;
  const shorts = look.gk ? '#222b45' : look.color2;
  const sock = look.gk ? '#222b45' : look.color;
  const o = rgba(OUTLINE, 0.6);
  const dx = anim === 'dive' ? (p.dx ?? 0) * 0.6 : (p.dx ?? 0);
  const lean = anim === 'dive' ? p.lean * 0.8 : p.lean;
  const dy = (p.dy ?? 0) * (anim === 'dive' ? 0.5 : 1);

  c.save();
  // the realistic figure is taller than the 64-unit design box (long legs + big head),
  // so it is drawn a touch smaller and sits low to keep hair and boots inside the frame
  // (checked by scripts/sprite-bounds.ts)
  c.translate(DESIGN / 2 - 1 + dx, 37 + p.bob * 0.85 + dy);
  c.rotate(lean);
  c.scale(0.88, 0.88);

  const leg = (back: boolean, ang: number, bend: number) => {
    const hipX = back ? -2.4 : 2.4;
    const [kx, ky] = limb(c, hipX, 5, ang, 6.4, 8.2, back ? shade(shorts, -30) : shorts);
    limb(c, hipX, 5, ang, 1.0, 8.4, back ? shade(shorts, -45) : shade(shorts, -18), false);
    const [tx, ty] = limb(c, kx, ky, ang, 3.0, 6.5, back ? skinDark : skin);
    dot(c, tx, ty, 3.0, back ? skinDark : skin, false);
    const a2 = ang - bend;
    const [ax, ay] = limb(c, tx, ty, a2, 6.8, 5.7, back ? shade(sock, -30) : sock);
    limb(c, tx, ty, a2, 1.4, 6.0, back ? shade(kit2, -30) : kit2, false);
    c.strokeStyle = back ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.38)';
    c.lineWidth = 0.8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(tx + Math.cos(a2) * 1.4, ty - Math.sin(a2) * 1.4 + 1.5);
    c.lineTo(ax + Math.cos(a2) * 1.4, ay - Math.sin(a2) * 1.4 - 1.2);
    c.stroke();
    drawBoot(c, ax, ay, a2, look, back);
  };

  const arm = (back: boolean, ang: number) => {
    const sx = back ? -5.6 : 5.6;
    const alen = 7.2 * (p.armLen ?? 1);
    const [ex, ey] = limb(c, sx, -14, ang, alen, 6.1, back ? shade(kit, -32) : kit);
    limb(c, ex, ey, ang, 1.0, 6.3, back ? shade(kit2, -30) : kit2, false);
    if (!back && look.captain) {
      const ax = sx + Math.sin(ang) * 2.0;
      const ay = -14 + Math.cos(ang) * 2.0;
      const bx = sx + Math.sin(ang) * 3.8;
      const by = -14 + Math.cos(ang) * 3.8;
      c.lineCap = 'round';
      c.strokeStyle = o;
      c.lineWidth = 6.7;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      c.strokeStyle = '#ffd23f';
      c.lineWidth = 5.6;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    }
    const a2 = ang + 0.25;
    const [hx, hy] = limb(c, ex, ey, a2, 5.6 * (p.armLen ?? 1), back ? 4.4 : 4.8, back ? skinDark : skin);
    if (look.gk) drawGlove(c, hx, hy, a2, look, back);
    else dot(c, hx, hy, back ? 2.2 : 2.5, back ? skinDark : skin);
  };

  leg(true, p.lLeg, p.lBend);
  leg(false, p.rLeg, p.rBend);
  arm(true, p.lArm);

  // shorts with two leg openings
  const sh = new Path2D();
  sh.moveTo(-7, 0);
  sh.lineTo(7, 0);
  sh.lineTo(6.4, 7.4);
  sh.quadraticCurveTo(4.2, 8.8, 2.2, 7.6);
  sh.lineTo(0.8, 4.6);
  sh.lineTo(-0.8, 4.6);
  sh.lineTo(-2.2, 7.6);
  sh.quadraticCurveTo(-4.2, 8.8, -6.4, 7.4);
  sh.closePath();
  c.fillStyle = shorts;
  c.fill(sh);
  c.strokeStyle = o;
  c.lineWidth = 1;
  c.stroke(sh);
  c.fillStyle = shade(shorts, -18);
  c.fillRect(-7, 0, 14, 1.8);
  c.strokeStyle = kit2;
  c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(-6.2, 0.6); c.lineTo(-5.8, 6.8); c.stroke();
  c.beginPath(); c.moveTo(6.2, 0.6); c.lineTo(5.8, 6.8); c.stroke();

  // torso: tapered jersey with fabric shading and kit pattern
  const t = new Path2D();
  t.moveTo(-7.2, -16.5);
  t.quadraticCurveTo(-8.6, -14, -7.6, -10);
  t.lineTo(-5.2, 1.5);
  t.quadraticCurveTo(0, 3, 5.2, 1.5);
  t.lineTo(7.6, -10);
  t.quadraticCurveTo(8.6, -14, 7.2, -16.5);
  t.quadraticCurveTo(0, -18.2, -7.2, -16.5);
  t.closePath();
  const grad = c.createLinearGradient(-8, 0, 8, 0);
  grad.addColorStop(0, shade(kit, -32));
  grad.addColorStop(0.5, kit);
  grad.addColorStop(1, shade(kit, 12));
  c.fillStyle = grad;
  c.fill(t);
  c.save();
  c.clip(t);
  const pat = look.pattern ?? 0;
  if (pat === 1 || pat === 3) {
    c.fillStyle = kit2;
    for (let x = -8; x < 9; x += 5.2) c.fillRect(x, -18, 2.5, 21);
  } else if (pat === 2) {
    c.fillStyle = kit2;
    c.fillRect(-9, -12, 18, 3.4);
    c.fillRect(-9, -4, 18, 3.4);
  }
  c.fillStyle = 'rgba(29,43,83,0.12)';
  c.fillRect(-8, -18, 3.4, 21);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.beginPath(); c.ellipse(4.4, -12.5, 2.6, 4.2, -0.2, 0, Math.PI * 2); c.fill();
  c.restore();
  c.strokeStyle = o;
  c.lineWidth = 1.1;
  c.stroke(t);
  // collar and a thin chest band
  c.fillStyle = kit2;
  c.beginPath();
  c.moveTo(-4.8, -16.2);
  c.quadraticCurveTo(0, -12.6, 4.8, -16.2);
  c.quadraticCurveTo(0, -13.8, -4.8, -16.2);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(-4.4, -15.8); c.quadraticCurveTo(0, -12.7, 4.4, -15.8); c.stroke();
  drawCrest(c, -1.2, -9.5, look);

  // neck behind the head
  c.fillStyle = skinDark;
  c.beginPath(); c.roundRect(-2.4, -23.5, 5.0, 7.5, 2.2); c.fill();
  c.fillStyle = skin;
  c.beginPath(); c.roundRect(-1.5, -23.2, 4.2, 6.4, 2); c.fill();

  // head: slightly turned toward the viewer, with two eyes and a small nose
  const hx = 1.4, hy = -30, rx = 8.1, ry = 9.1;
  c.fillStyle = hairDark;
  if (look.hairStyle === 2) {
    for (const [ax, ay, ar] of [[-5, -6, 5], [0, -10, 5.5], [6, -7, 4.6], [-8, 1, 3.8]] as const) {
      c.beginPath(); c.arc(hx + ax, hy + ay, ar, 0, Math.PI * 2); c.fill();
    }
  } else {
    c.beginPath(); c.ellipse(hx - 0.8, hy - 1, rx + 1.1, ry + 0.8, 0, Math.PI * 0.9, Math.PI * 2.1); c.fill();
  }
  // ear
  c.fillStyle = skinDark;
  c.beginPath(); c.ellipse(hx - 6.6, hy + 1.2, 2.3, 3.1, -0.1, 0, Math.PI * 2); c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.4); c.lineWidth = 0.8; c.stroke();
  c.strokeStyle = shade(skin, -38); c.lineWidth = 0.7;
  c.beginPath(); c.arc(hx - 6.4, hy + 1.4, 1.2, -0.7, 0.9); c.stroke();
  // face
  const fg = c.createLinearGradient(hx - 7, 0, hx + 8, 0);
  fg.addColorStop(0, skinDark);
  fg.addColorStop(0.55, skin);
  fg.addColorStop(1, skinLight);
  c.fillStyle = fg;
  c.beginPath(); c.ellipse(hx, hy, rx, ry, 0.02, 0, Math.PI * 2); c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.45); c.lineWidth = 1; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.18)';
  c.beginPath(); c.ellipse(hx + 2.5, hy - 4.5, 4.4, 2.6, -0.35, 0, Math.PI * 2); c.fill();
  // hair on top
  c.fillStyle = hair;
  c.beginPath();
  if (look.hairStyle === 1) {
    c.moveTo(hx - rx, hy - 2);
    c.lineTo(hx - 6, hy - 10); c.lineTo(hx - 3, hy - 6);
    c.lineTo(hx + 1, hy - 12); c.lineTo(hx + 4, hy - 7);
    c.lineTo(hx + 8, hy - 9); c.lineTo(hx + rx, hy - 3);
  } else if (look.hairStyle === 2) {
    c.arc(hx, hy - 1, rx + 2.2, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(hx + 7, hy - 5);
    c.quadraticCurveTo(hx, hy - 9, hx - 7, hy - 4);
  } else if (look.hairStyle === 3) {
    c.arc(hx - 0.5, hy - 1, rx + 0.8, Math.PI * 1.04, Math.PI * 1.98);
    c.lineTo(hx + 7, hy - 4);
    c.quadraticCurveTo(hx + 1, hy - 9, hx - 7, hy - 3);
  } else {
    c.arc(hx - 0.4, hy - 1.2, rx + 0.8, Math.PI * 1.03, Math.PI * 1.97);
    c.lineTo(hx + 6.5, hy - 4.5);
    c.quadraticCurveTo(hx, hy - 8, hx - 7, hy - 3.5);
  }
  c.closePath(); c.fill();
  c.strokeStyle = rgba(hairLight, 0.7); c.lineWidth = 1;
  c.beginPath(); c.arc(hx - 0.5, hy - 3, rx - 1.6, Math.PI * 1.15, Math.PI * 1.55); c.stroke();
  if (look.hairStyle === 3) {
    c.fillStyle = hairDark;
    c.beginPath(); c.arc(hx - 6.6, hy - 3, 3.1, 0, Math.PI * 2); c.fill();
  }
  // brows and eyes
  const eyes = p.eyes ?? 'open';
  c.strokeStyle = hairDark; c.lineWidth = 1.05; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx + 0.6, hy - 2.6); c.lineTo(hx + 3.2, hy - 3.1); c.stroke();
  c.beginPath(); c.moveTo(hx + 4.6, hy - 2.7); c.lineTo(hx + 7.2, hy - 3.0); c.stroke();
  if (eyes === 'happy') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1.2;
    c.beginPath(); c.arc(hx + 2.0, hy + 0.1, 1.8, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
    c.beginPath(); c.arc(hx + 5.9, hy, 2.1, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
  } else if (eyes === 'closed') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1.2;
    c.beginPath(); c.arc(hx + 2.0, hy + 0.3, 1.8, Math.PI * 0.12, Math.PI * 0.88); c.stroke();
    c.beginPath(); c.arc(hx + 5.9, hy + 0.2, 2.1, Math.PI * 0.12, Math.PI * 0.88); c.stroke();
  } else {
    for (const [ex, er] of [[hx + 2.0, 1.35], [hx + 5.9, 1.7]] as const) {
      c.fillStyle = '#fff';
      c.beginPath(); c.ellipse(ex, hy + 0.2, er, er * 1.15, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(OUTLINE, 0.35); c.lineWidth = 0.6; c.stroke();
      c.fillStyle = '#4a2c17';
      c.beginPath(); c.arc(ex + 0.5, hy + 0.3, er * 0.62, 0, Math.PI * 2); c.fill();
      c.fillStyle = OUTLINE;
      c.beginPath(); c.arc(ex + 0.6, hy + 0.3, er * 0.34, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(ex + 0.9, hy - 0.2, 0.35, 0, Math.PI * 2); c.fill();
    }
  }
  // nose, cheek and mouth
  c.fillStyle = shade(skin, -10);
  c.beginPath(); c.ellipse(hx + 8.0, hy + 1.8, 1.5, 1.1, 0.25, 0, Math.PI * 2); c.fill();
  c.strokeStyle = rgba(OUTLINE, 0.25); c.lineWidth = 0.6;
  c.beginPath(); c.arc(hx + 8.3, hy + 2.1, 0.9, 0.1, Math.PI * 0.9); c.stroke();
  c.fillStyle = 'rgba(255,107,107,0.26)';
  c.beginPath(); c.ellipse(hx + 4.4, hy + 4.8, 2.6, 1.6, 0.15, 0, Math.PI * 2); c.fill();
  c.lineCap = 'round';
  if (p.open) {
    c.fillStyle = '#7a2e2e';
    c.beginPath(); c.ellipse(hx + 5.0, hy + 6.0, 2.2, 1.9, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e06b6b';
    c.beginPath(); c.ellipse(hx + 5.0, hy + 6.6, 1.3, 0.8, 0, 0, Math.PI * 2); c.fill();
  } else {
    c.strokeStyle = '#7a2e2e'; c.lineWidth = 1.1;
    c.beginPath(); c.arc(hx + 4.8, hy + 4.8, 2.4, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  }

  arm(false, p.rArm);
  c.restore();
}

/** Build a sprite-sheet canvas holding every animation frame in one row. */
export function buildSheet(look: Look, style: MatchStyle = 'klasik'): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = FRAME * TOTAL_FRAMES;
  cv.height = FRAME;
  const c = cv.getContext('2d')!;
  let col = 0;
  for (const a of ANIMS) {
    for (let i = 0; i < a.frames; i++) {
      const p = poseFor(a.name, i, a.frames);
      c.save();
      c.translate(col * FRAME, 0);
      c.scale(D, D);
      if (style === 'realistik') drawFigureReal(c, p, look, a.name, i);
      else if (style === 'chibi') drawFigureChibi(c, p, look);
      else if (style === 'papan') drawToken(c, p, look, a.name, i);
      else drawFigure(c, p, look);
      c.restore();
      col++;
    }
  }
  return cv;
}

function pentagon(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

export function buildBall(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 28;
  const c = cv.getContext('2d')!;
  const cx = 14;
  const cy = 14;
  const r = 12.2;
  // soft underside shadow
  c.fillStyle = 'rgba(29,43,83,0.18)';
  c.beginPath();
  c.arc(cx + 0.8, cy + 1.2, r, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 28, 28);
  // curved panels and a little shading
  c.fillStyle = 'rgba(29,43,83,0.10)';
  c.beginPath();
  c.arc(cx - 4, cy + 4, r, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(29,43,83,0.18)';
  c.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6);
    c.quadraticCurveTo(cx + Math.cos(a + 0.35) * 8.2, cy + Math.sin(a + 0.35) * 8.2, cx + Math.cos(a + 0.5) * 12, cy + Math.sin(a + 0.5) * 12);
    c.stroke();
  }
  // central and outer pentagons
  c.fillStyle = '#222b45';
  pentagon(c, cx, cy, 3.5, -Math.PI / 2);
  c.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    pentagon(c, cx + Math.cos(a) * 9.2, cy + Math.sin(a) * 9.2, 2.7, a + Math.PI / 2);
    c.fill();
  }
  // highlight
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath();
  c.ellipse(cx - 4.5, cy - 5.5, 3.4, 1.8, -0.6, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = '#222b45';
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
  return cv;
}
