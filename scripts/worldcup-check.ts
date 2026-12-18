/** Logic check for the World Cup. Run: npx tsx scripts/worldcup-check.ts */
import { newGame, endSeason, playWorldCup, matchSetups, userClub, applyResult, worldCupOutcome, type MatchResult } from '../src/game/world';
import { simulate } from '../src/game/engine';

const inp = { manager: 'Test', name: 'WC FC', icon: 1, color: '#204090', color2: '#ffffff', awayColor: '#ffffff', awayColor2: '#204090', stadium: 0 } as const;
const blankStats = [{ shots: 0, sot: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, corners: 0, offsides: 0, poss: 0, yellows: 0, reds: 0 }, { shots: 0, sot: 0, passes: 0, passOk: 0, tackles: 0, fouls: 0, corners: 0, offsides: 0, poss: 0, yellows: 0, reds: 0 }] as never;
const res = (hg: number, ag: number): MatchResult => ({ score: [hg, ag], events: [], stats: blankStats, players: [] as never });

// qualification: top two in an even season
const g = newGame(inp);
g.season = 2;
const me = g.userClub;
const row = g.tables[userClub(g).div].find((r) => r.club === me)!;
row.pts = 999;
endSeason(g);
if (!g.worldcup?.qualified) throw new Error('FAIL: top two in an even season did not qualify');
console.log('qualified after endSeason ✓ (season', g.season, ')');

// three guest selections exist, foreign, not in league tables
const guests = g.clubs.filter((c) => c.worldcupTeam);
if (guests.length !== 3) throw new Error(`FAIL: ${guests.length} guest selections`);
if (g.tables.some((t) => t.some((r) => guests.some((c) => c.id === r.club)))) throw new Error('FAIL: guests joined a league table');
console.log('guests:', guests.map((c) => c.name).join(', '));

// play all three rounds to the trophy
for (let round = 0; round < 3; round++) {
  const f = playWorldCup(g);
  if (!f || f.comp !== 'worldcup') throw new Error('FAIL: no worldcup fixture');
  const [h, a] = matchSetups(g, f);
  const sim = simulate(h, a);
  // force a win with a clean sheet for determinism
  g.worldcup!.oppId = f.away === me ? f.home : f.away;
  finish(g, f, res(f.home === me ? 2 : 0, f.home === me ? 0 : 2));
  console.log('round', round + 1, 'label:', f.label, '| sim check', sim.score.join('-'));
}
if (g.trophies.some((t) => t.name === '🏆 World Cup') === false) throw new Error('FAIL: no World Cup trophy');
if (g.worldcup?.qualified !== false || g.worldcup.round !== 0) throw new Error('FAIL: worldcup not closed after the title');
console.log('trophy ✓ | coins', g.balance);

// losing knocks you out
const g2 = newGame(inp);
g2.worldcup = { qualified: true, failed: false, round: 0, oppId: -1, teamIds: [] };
const f2 = playWorldCup(g2)!;
finish(g2, f2, res(f2.home === g2.userClub ? 0 : 3, f2.home === g2.userClub ? 3 : 0));
if (g2.worldcup.qualified !== false || !g2.worldcup.failed) throw new Error('FAIL: loss did not eliminate');
if (g2.news.some((n) => n.text.includes('out of the World Cup')) === false) throw new Error('FAIL: no elimination news');
console.log('elimination ✓');

function finish(gs: typeof g, f: NonNullable<ReturnType<typeof playWorldCup>>, r: MatchResult) {
  // applyResult + worldCupOutcome, mirroring what finishUserMatch does for this comp
  applyResult(gs, f, r);
  worldCupOutcome(gs, f);
}

console.log('WORLDCUP ALL OK');
