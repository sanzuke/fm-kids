/**
 * End-to-end check of the Challenge a Friend client layer against the LIVE backend:
 * sign in through the real store, publish a real snapshot, list, play it, take it down.
 * Run while the backend container is up: npx tsx scripts/challenge-e2e.ts
 */
import { newGame, buildChallengeSnapshot, playChallenge, matchSetups } from '../src/game/world';
import { simulate } from '../src/game/engine';
import { useServer } from '../src/api/server';
import { publishChallenge, listChallenges, unpublishChallenge } from '../src/api/challenges';

const URL = 'http://localhost:8000/api';
const email = `e2e-$(date +%s)@example.test`.replace('$(date +%s)', String(Date.now()));

useServer.getState().setUrl(URL);
const ok = await useServer.getState().signIn(URL, 'register', { email, password: 'password123', name: 'E2E Manager' });
if (!ok) throw new Error('FAIL: sign-in/register failed');
console.log('signed in as:', useServer.getState().user?.name, '(token set:', !!useServer.getState().token + ')');

// A real club snapshot from a fresh world, exactly what the button sends
const g = newGame({ manager: 'E2E Manager', name: 'E2E United', icon: 3, color: '#0b6e4f', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#0b6e4f', stadium: 0 });
const snap = buildChallengeSnapshot(g);
const published = await publishChallenge(snap);
console.log('published:', published.code, published.club, 'strength', published.strength, 'players', published.players.length);

const list = await listChallenges();
const mine = list.find((c) => c.code === published.code);
if (!mine?.mine) throw new Error('FAIL: published challenge not in list with mine=true');
console.log('list ok:', list.length, 'challenge(s), mine flagged');

// The other side: another manager plays it (new save, new user would do the same call)
const opp = newGame({ manager: 'Sari', name: 'Garuda FC', icon: 5, color: '#1d6fe0', color2: '#ffd23f', awayColor: '#ffffff', awayColor2: '#1d6fe0', stadium: 1 });
const fx = playChallenge(opp, { ...mine, mine: false }, true);
const [h, a] = matchSetups(opp, fx);
const res = simulate(h, a);
console.log('match:', fx.label, '→', res.score.join('-'));

if (!opp.clubs.some((c) => c.challengeCode === mine.code)) throw new Error('FAIL: guest club not built');
if (fx.comp !== 'friendly') throw new Error('FAIL: not a friendly');

await unpublishChallenge(mine.code);
const after = await listChallenges();
if (after.some((c) => c.code === mine.code)) throw new Error('FAIL: challenge still listed after take-down');
console.log('take-down ok');
console.log('E2E ALL OK');
