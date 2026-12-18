/** Logic check for challenge-mode scenarios. Run: npx tsx scripts/scenario-check.ts */
import { newGame, SCENARIOS, userSquad, userClub, userFixture, currentStep } from '../src/game/world';

const inp = { manager: 'Test', name: 'Scenario FC', icon: 1, color: '#204090', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#204090', stadium: 0 } as const;

const base = newGame(inp);
console.log('normal: balance', base.balance, 'squad', userSquad(base).length, 'div', userClub(base).div);

const broke = newGame(inp, undefined, 'broke');
if (broke.balance !== 200) throw new Error(`FAIL: broke balance ${broke.balance}`);
const bsq = userSquad(broke);
if (bsq.length < 11 || bsq.length > 14) throw new Error(`FAIL: broke squad size ${bsq.length}`);
if (!broke.news.some((n) => n.text.includes('broke'))) throw new Error('FAIL: no broke news');
if (broke.tactics.lineup.length !== 11) throw new Error('FAIL: broke lineup incomplete');
console.log('broke OK: balance', broke.balance, '| squad', bsq.length, '| ages', bsq.map((p) => p.age).join(','));

const rescue = newGame(inp, undefined, 'rescue');
const rclub = userClub(rescue);
if (rclub.div !== 2) throw new Error(`FAIL: rescue div ${rclub.div}`);
for (let d = 0; d < 3; d++) {
  const n = rescue.clubs.filter((c) => c.div === d).length;
  if (n !== 8) throw new Error(`FAIL: rescue div ${d} has ${n} clubs`);
}
if (!rescue.tables[2].some((r) => r.club === rescue.userClub)) throw new Error('FAIL: user not in Bronze table');
const rfx = userFixture(rescue);
if (!rfx) throw new Error('FAIL: no rescue fixture this step');
if (!currentStep(rescue)) throw new Error('FAIL: steps missing');
if (!rescue.clubs[rescue.rival!] || rescue.clubs[rescue.rival!].div !== 2) throw new Error('FAIL: rival not in Bronze');
if (!rescue.news.some((n) => n.text.includes('rescue'))) throw new Error('FAIL: no rescue news');
console.log('rescue OK: div', rclub.div, '| rep', rclub.rep, '| next:', rfx.label);

const cuprun = newGame(inp, undefined, 'cuprun');
if (!cuprun.scenario || cuprun.scenario.id !== 'cuprun') throw new Error('FAIL: cuprun scenario not set');
if (userClub(cuprun).div !== userClub(base).div) throw new Error('FAIL: cuprun changed the world');
console.log('cuprun OK: scenario', cuprun.scenario.id, 'season', cuprun.scenario.season);

if (SCENARIOS.length !== 3) throw new Error('FAIL: scenario list wrong');
console.log('SCENARIOS ALL OK');
