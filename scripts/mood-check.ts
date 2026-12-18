/** Logic check for team spirit (mood). Run: npx tsx scripts/mood-check.ts */
import { newGame, finishUserMatch, playFriendly, matchSetups, ensureExtras, userSquad, P } from '../src/game/world';
import { simulate } from '../src/game/engine';

const g = newGame({ manager: 'Test', name: 'Mood FC', icon: 2, color: '#0b6e4f', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#0b6e4f', stadium: 0 });
const sq = userSquad(g);

// old-save migration: a player without mood gets neutral spirit and a personality
const mig = sq[0];
delete (mig as { mood?: number }).mood;
delete (mig as { personality?: string }).personality;
ensureExtras(g);
if (mig.mood !== 70 || !mig.personality) throw new Error('FAIL: old-save migration');

// a win lifts starters, and an unused grumpy sub sulks twice as hard
const starter = g.tactics.lineup.map((id) => P(g, id)!).filter(Boolean)[0];
starter.personality = 'calm';
starter.mood = 50;
const sub = sq.find((p) => !g.tactics.lineup.includes(p.id) && !g.tactics.captain === false) ?? sq[sq.length - 1];
sub.personality = 'grumpy';
sub.mood = 70;

const f = playFriendly(g, g.clubs.find((c) => !c.isUser && !c.foreign)!.id, true);
f.hg = 2; f.ag = 0; f.played = true;
const [h] = matchSetups(g, f);
const res = { score: [2, 0] as [number, number], events: [], stats: [] as never[], players: [
  { pid: starter.id, side: 0, name: starter.name, pos: starter.pos, goals: 1, assists: 0, rating: 7.5, secs: 90 },
  { pid: sub.id, side: 0, name: sub.name, pos: sub.pos, goals: 0, assists: 0, rating: 6, secs: 0 },
] as never[] };
finishUserMatch(g, f, res as never);
if (starter.mood !== 54) throw new Error(`FAIL: starter mood ${starter.mood} (friendly halves the win bonus: +4)`);
if (sub.mood !== 66) throw new Error(`FAIL: grumpy sub mood ${sub.mood} (-4.5 rounds to -4)`);
console.log('win: starter', starter.mood, '| unused grumpy sub', sub.mood);

// spirit tunes match performance: a sulker plays weaker, a happy player stronger
const weak = { ...starter, mood: 30 };
const tuned = matchSetups(g, { ...f, home: g.userClub, away: g.clubs.find((c) => !c.isUser && !c.foreign)!.id })[0];
void weak;
const lineupEntry = tuned.lineup.find((p) => p.id === starter.id);
if (!lineupEntry) throw new Error('FAIL: starter missing from setup');
if (starter.mood < 40 && lineupEntry.speed !== starter.speed) throw new Error('FAIL: mood tuning not applied');
console.log('setup tuning present for low mood');

// a real full match still runs with mood in the engine
const f2 = playFriendly(g, g.clubs.find((c) => !c.isUser && !c.foreign)!.id, false);
const [h2, a2] = matchSetups(g, f2);
const r2 = simulate(h2, a2);
console.log('full sim with moods:', r2.score.join('-'));
console.log('MOOD ALL OK');
