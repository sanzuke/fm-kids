/** Logic check for set pieces: corner crosses, throw-in announcements and in-match penalties.
 * Run: npx tsx scripts/setpiece-check.ts */
import { newGame, matchSetups } from '../src/game/world';
import { MatchEngine, W, H } from '../src/game/engine';

const g = newGame({ manager: 'T', name: 'Set Piece FC', icon: 1, color: '#204090', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#204090', stadium: 0 });
const [h, a] = matchSetups(g, { home: g.userClub, away: g.clubs.find((c) => !c.isUser && !c.foreign)!.id } as never);

// --- full-match event census: corners and throw-ins must actually happen ---
let corners = 0, throws = 0, goalkicks = 0, freekicks = 0;
const e0 = new MatchEngine(h, a);
e0.onEvent = (ev) => {
  if (ev.type === "corner" || ev.text.includes("Corner")) corners++;
  else if (ev.text.includes('Throw-in')) throws++;
  else if (ev.text.includes('Goal kick')) goalkicks++;
  else if (ev.text.includes('Free kick')) freekicks++;
};
e0.runToEnd(1 / 12);
console.log('census: corners', corners, '| throws', throws, '| goal kicks', goalkicks, '| free kicks', freekicks);
if (corners === 0) throw new Error('FAIL: no corner in a full match');
if (throws === 0) throw new Error('FAIL: no throw-in in a full match');
if (goalkicks === 0) throw new Error('FAIL: no goal kick in a full match');

// --- penalty: force one and walk the sequence ---
const e = new MatchEngine(h, a);
const side = 0;
const events: string[] = [];
e.onEvent = (ev) => events.push(`${ev.type}: ${ev.text}`);
(e as unknown as { restart: (k: string, s: 0 | 1, x: number, y: number) => void }).restart('penalty', side, W - 11, H / 2);
if (e.penaltyT <= 0) throw new Error('FAIL: penalty window not opened');
// everyone except the taker and the defending keeper is outside the box
const takerId = (e as unknown as { ball: { taker: { id: number } | null } }).ball.taker?.id;
for (const ag of (e as unknown as { agents: { x: number; y: number; side: number; slotPos: string; id: number }[] }).agents) {
  if (ag.id === takerId || (ag.slotPos === 'GK' && ag.side !== side)) continue;
  if (ag.x > W - 17.5) throw new Error(`FAIL: agent ${ag.id} inside the box during a penalty (x ${ag.x})`);
}
if (!events.some((t) => t.includes('PENALTY'))) throw new Error('FAIL: no penalty announcement');
console.log('penalty set ✓ | taker id', takerId);

// the taker must shoot within a few seconds and the match must resolve the attempt
let shotSeen = false, resolved = 0;
for (let i = 0; i < 600; i++) {
  e.step(1 / 12);
  if (events.some((t) => t.startsWith('shot'))) shotSeen = true;
  if (shotSeen && (e.ball.dead > 0 || e.phase === 'goal' || events.some((t) => t.startsWith('save')))) { resolved = i; break; }
}
if (!shotSeen) throw new Error('FAIL: penalty taker never shot');
console.log('penalty taken ✓ resolved after', resolved, 'steps | last events:', events.slice(-3).join(' | '));
if (!events.some((t) => t.startsWith('goal') || t.startsWith('save') || t.startsWith('miss'))) throw new Error('FAIL: penalty attempt unresolved');
console.log('SET PIECES ALL OK');
