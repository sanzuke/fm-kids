/** Logic check: publish snapshot → play challenge → full match sim. Run: npx tsx scripts/challenge-check.ts */
import { newGame, buildChallengeSnapshot, playChallenge, matchSetups } from '../src/game/world';
import { simulate } from '../src/game/engine';

const A = newGame({ manager: 'Budi', name: 'Bintang Muda', icon: 2, color: '#cc2222', color2: '#ffffff', awayColor: '#2244cc', awayColor2: '#ffffff', stadium: 0 });
const snap = { ...buildChallengeSnapshot(A), code: 'test-code-123', mine: false } as const;

const B = newGame({ manager: 'Sari', name: 'Garuda FC', icon: 5, color: '#1d6fe0', color2: '#ffd23f', awayColor: '#ffffff', awayColor2: '#1d6fe0', stadium: 1 });
const fx = playChallenge(B, snap, true);
const guest = B.clubs.find((c) => c.challengeCode === snap.code);
console.log('fixture:', fx.label, '| guest:', guest?.name, '| players:', B.players.filter((p) => p.clubId === guest?.id).length);

const [h, a] = matchSetups(B, fx);
const res = simulate(h, a);
console.log('score:', res.score.join('-'), '| events:', res.events.length);

if (!guest || guest.name !== 'Bintang Muda') throw new Error('FAIL: guest club missing/wrong');
if (B.players.filter((p) => p.clubId === guest.id).length !== snap.players.length) throw new Error('FAIL: guest squad size wrong');
if (fx.comp !== 'friendly') throw new Error('FAIL: challenge must be a friendly');
if (!fx.label.includes('Budi')) throw new Error('FAIL: label missing manager');
if (!Number.isFinite(res.score[0]) || !Number.isFinite(res.score[1])) throw new Error('FAIL: sim produced no score');
if (res.score[0] + res.score[1] < 0) throw new Error('FAIL: bad score');

// away variant + a second visit refreshes the squad without duplicating
const fx2 = playChallenge(B, snap, false);
const before = B.players.length;
playChallenge(B, snap, true);
const after = B.players.length;
if (before !== after) throw new Error('FAIL: replaying a challenge duplicates players');
if (fx2.away !== B.userClub) throw new Error('FAIL: away variant wrong sides');

// a stale (different) snapshot for the same code rebuilds the squad
const snap2 = { ...snap, strength: 40, players: snap.players.slice(0, 11) } as typeof snap;
playChallenge(B, snap2, true);
const n = B.players.filter((p) => p.clubId === guest.id).length;
if (n !== 11) throw new Error(`FAIL: squad refresh left ${n} players`);
console.log('ALL OK');
