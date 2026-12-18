/** Quick logic check for retirement → club legend → academy regen. Run: npx tsx scripts/legends-check.ts */
import { newGame, userSquad, endSeason } from '../src/game/world';

const g = newGame({ manager: 'Test', name: 'Test United', icon: 0, color: '#cc2222', color2: '#ffffff', awayColor: '#2244cc', awayColor2: '#ffffff', stadium: 0 });
const club = g.clubs[g.userClub];
const sq = userSquad(g);
const vet = sq.slice().sort((a, b) => b.ovr - a.ovr)[0];
vet.age = 40;
vet.ovr = 70;
vet.ovrHistory = [60, 65, 70];
vet.career = [
  { season: 1, club: club.name, apps: 14, goals: 5, assists: 3, rating: 7.1 },
  { season: 2, club: club.name, apps: 13, goals: 8, assists: 2, rating: 7.5 },
];
vet.apps = 27; vet.goals = 13; vet.assists = 5;

const academyBefore = g.players.filter((p) => p.clubId === -2).length;
endSeason(g);

const legend = g.legends!.find((l) => l.name === vet.name);
console.log('legend entry:', JSON.stringify(legend));
const heirNews = g.news.find((n) => n.text.includes('heir of'));
console.log('heir news:', heirNews?.text);
const academyAfter = g.players.filter((p) => p.clubId === -2).length;
const vetAfter = g.players.find((p) => p.id === vet.id);
console.log('vet clubId after:', vetAfter?.clubId, 'academy size:', academyBefore, '->', academyAfter);

if (!legend) throw new Error('FAIL: no legend recorded');
if (legend.seasons !== 2 || legend.apps !== 27 || legend.goals !== 13 || legend.assists !== 5 || legend.peak !== 70) throw new Error('FAIL: legend stats wrong');
if (legend.season !== 1) throw new Error('FAIL: retirement season wrong');
if (vetAfter?.clubId !== -1) throw new Error('FAIL: veteran not released');
if (academyAfter <= academyBefore) throw new Error('FAIL: no regen added (academy had room)');
if (!heirNews) throw new Error('FAIL: no heir news');
const heirPot = g.players.filter((p) => p.clubId === -2).map((p) => p.pot);
if (heirPot.some((v) => v > 96 || v <= 30)) throw new Error('FAIL: regen potential out of range');
console.log('ALL OK');
