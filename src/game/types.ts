export type Pos = 'GK' | 'CB' | 'LB' | 'RB' | 'CM' | 'CAM' | 'CDM' | 'LW' | 'RW' | 'ST';
export const POSITIONS: Pos[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'];
export type Attr = 'speed' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'stamina';
export const ATTRS: Attr[] = ['speed', 'shooting', 'passing', 'dribbling', 'defending', 'stamina'];
export const ATTR_LABEL: Record<Attr, string> = {
  speed: 'Speed',
  shooting: 'Shooting',
  passing: 'Passing',
  dribbling: 'Dribbling',
  defending: 'Defending',
  stamina: 'Stamina',
};
export const ATTR_ICON: Record<Attr, string> = {
  speed: '⚡',
  shooting: '🎯',
  passing: '🤝',
  dribbling: '🌀',
  defending: '🛡️',
  stamina: '❤️',
};
export type FormationId = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '3-4-3';
export type Mentality = 0 | 1 | 2; // defend, balanced, attack
export type Style = 'short' | 'long' | 'counter';
export type Comp = 'league' | 'cup' | 'tournament' | 'friendly' | 'continental' | 'worldcup';

/** One finished season, kept on the player for the profile page. */
export interface CareerSeason {
  season: number;
  club: string;
  apps: number;
  goals: number;
  assists: number;
  /** average match rating that season, 0 when no rating was recorded */
  rating: number;
}

export interface Player {
  id: number;
  name: string;
  /** catalogue id on the server: the same master identity is reused in every save (absent for players invented locally) */
  catalogId?: number;
  age: number;
  pos: Pos;
  ovr: number;
  pot: number;
  speed: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  stamina: number;
  value: number;
  salary: number;
  clubId: number; // -1 = free agent, -2 = in the user's youth academy
  skin: number;
  hair: number;
  hairStyle: number;
  goals: number;
  assists: number;
  apps: number;
  ratingSum: number;
  training: Attr | null;
  trainProgress: number;
  /** positions learned in training, played as well as the natural one (absent on older saves) */
  extraPos?: Pos[];
  /** position being learned now, with progress 0..100 */
  posTraining?: Pos | null;
  posProgress?: number;
  /** matchdays still out injured, matches still suspended, yellow cards collected this season (absent on older saves) */
  injury?: number;
  ban?: number;
  yellows?: number;
  /** whole seasons left on the current contract; renewed or left when it hits 0 (absent on older saves) */
  contract?: number;
  /** shirt number, and the club it was given at: a number is only valid at that club (absent on older saves) */
  num?: number;
  numClub?: number;
  ovrHistory: number[];
  nat?: string;
  /** nationality name when the game has no flag for it (online players only) */
  natName?: string;
  loan?: { from: number; untilStep: number; share: number; season: number };
  askPrice?: number;
  seasonGoals: number;
  seasonAssists: number;
  seasonApps: number;
  seasonRating: number;
  /** finished seasons, oldest first (absent on older saves) */
  career?: CareerSeason[];
  /** how the player reacts to club life (absent on older saves) */
  personality?: Personality;
  /** team spirit 0–100; it nudges match performance a little (absent on older saves) */
  mood?: number;
}

export interface Club {
  id: number;
  name: string;
  icon: number;
  color: string;
  color2: string;
  awayColor: string;
  awayColor2: string;
  div: number;
  rep: number;
  stadium: number;
  formation: FormationId;
  isUser: boolean;
  /** 0 solid, 1 vertical stripes, 2 hoops, 3 halves (user club only; bought in the kit shop) */
  kitPattern?: number;
  /** guest club from abroad: never plays in the league tables */
  foreign?: boolean;
  /** the friend-challenge share code this guest club was built from (absent otherwise) */
  challengeCode?: string;
  /** a World Cup national selection (foreign guest, rebuilt every edition) */
  worldcupTeam?: boolean;
  /** real-world club (Liverpool, Chelsea…) added because one of its players entered the world; trades but never competes */
  imported?: boolean;
}

/** How big a sponsor is: local shops, national brands, or worldwide names. */
export type SponsorTier = 'local' | 'national' | 'global';

/** What a sponsor asks for each season of the contract. */
export type SponsorObjectiveKind = 'top4' | 'top2' | 'champion' | 'cup' | 'wins';

export interface SponsorObjective {
  kind: SponsorObjectiveKind;
  /** league wins needed for kind 'wins'; ignored otherwise */
  target: number;
  /** coins paid when the objective is met */
  bonus: number;
  /** English description, translated when shown */
  label: string;
}

/** A signed sponsorship: pays every week for a fixed number of weeks. */
export interface SponsorDeal {
  id: number;
  name: string;
  icon: string;
  tier: SponsorTier;
  /** coins paid at the end of every match week */
  weekly: number;
  /** coins paid once, when the contract is signed */
  signing: number;
  /** extra coins for every win in a competition match */
  winBonus: number;
  /** weeks the contract lasts in total */
  weeks: number;
  /** weeks still to be paid, including the current one */
  weeksLeft: number;
  signedSeason: number;
  /** checked at the end of every season while the contract runs */
  objective: SponsorObjective;
}

/** An unsigned sponsorship offer on the Finance screen. */
export interface SponsorOffer {
  id: number;
  name: string;
  icon: string;
  tier: SponsorTier;
  weekly: number;
  signing: number;
  winBonus: number;
  weeks: number;
  objective: SponsorObjective;
}

/** The alternate careers a manager can start from the menu. */
export type ScenarioId = 'broke' | 'rescue' | 'cuprun';

/** How a player tends to react to life at the club; it modulates how their mood moves. */
export type Personality = 'calm' | 'cheerful' | 'grumpy' | 'shy' | 'leader';
export const PERSONALITIES: Personality[] = ['calm', 'cheerful', 'grumpy', 'shy', 'leader'];
export const PERSONALITY_ICON: Record<Personality, string> = {
  calm: '😌', cheerful: '😄', grumpy: '😠', shy: '😶', leader: '🧭',
};
export const PERSONALITY_LABEL: Record<Personality, string> = {
  calm: 'Calm', cheerful: 'Cheerful', grumpy: 'Grumpy', shy: 'Shy', leader: 'Leader',
};
export const PERSONALITY_DESC: Record<Personality, string> = {
  calm: 'Takes wins and losses in stride.',
  cheerful: 'Bounces back quickly after setbacks.',
  grumpy: 'Sulks when left out of the team.',
  shy: 'Barely reacts to results either way.',
  leader: 'Lifted by big nights, especially as captain.',
};

/** A finished friendly played against a published club, reported back to its owner. */
export interface ChallengeResult {
  /** the manager who played the match */
  manager: string;
  club: string;
  /** goals: the challenge club's own first, then the challenger's */
  hg: number;
  ag: number;
  /** true when the challenge club was the home side */
  home: boolean;
  scorers: { name: string; min: number; /** 0 = challenge club, 1 = challenger */ side: number }[];
  at: number;
}

/** One compact player inside a friend challenge: the minimum a match needs. */
export interface ChallengePlayer {
  name: string;
  pos: Pos;
  ovr: number;
  pot: number;
  age: number;
  speed: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  stamina: number;
  skin: number;
  hair: number;
  hairStyle: number;
  num?: number;
}

/** A published friend challenge: another manager's club, ready to be played. */
export interface FriendChallenge {
  /** the server's share code */
  code: string;
  manager: string;
  club: string;
  icon: number;
  color: string;
  color2: string;
  season: number;
  formation: FormationId;
  mentality: Mentality;
  style: Style;
  /** average overall of the squad's best eleven */
  strength: number;
  players: ChallengePlayer[];
  /** true when this challenge belongs to the signed-in manager */
  mine?: boolean;
  /** recent matches others played against this club (absent until the first report) */
  results?: ChallengeResult[];
}

/** A retired player honoured in the Trophy Room as a club legend. */
export interface Legend {
  name: string;
  pos: Pos;
  /** finished seasons played for the manager's club */
  seasons: number;
  apps: number;
  goals: number;
  assists: number;
  /** best overall rating reached while at the club */
  peak: number;
  /** season of retirement */
  season: number;
}

/** One chairman challenge for the current week. */
export interface Challenge {
  kind: 'win' | 'win2' | 'clean' | 'three' | 'young' | 'derby';
  text: string;
  reward: number;
  done: boolean;
}

/** The inter-continental Champions Cup state; qualified by winning the top flight. */
/** The World Cup: a three-round knockout against national all-star selections. */
export interface WorldCup {
  qualified: boolean;
  failed: boolean;
  round: number;
  oppId: number;
  teamIds: number[];
}

export interface Continental {
  qualified: boolean;
  failed: boolean;
  round: number;
  oppId: number;
  foreignIds: number[];
}

export interface Scorer {
  pid: number;
  name: string;
  min: number;
  side: 0 | 1;
}

export interface Fixture {
  id: number;
  comp: Comp;
  step: number;
  round: number;
  home: number;
  away: number;
  played: boolean;
  hg: number;
  ag: number;
  pens?: [number, number];
  div: number;
  label: string;
  season: number;
  scorers?: Scorer[];
  /** share code of the friend challenge this friendly was played against (absent otherwise) */
  challengeCode?: string;
}

export interface TableRow {
  club: number;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface Tactics {
  formation: FormationId;
  /** Set once the manager moves a position on the pitch; replaces the formation's standard layout. */
  slots?: { pos: Pos; u: number; v: number }[];
  lineup: number[];
  mentality: Mentality;
  style: Style;
  captain: number;
}

export interface Step {
  kind: 'league' | 'cup' | 'tournament';
  round: number;
  label: string;
}

export interface NewsItem {
  id: number;
  step: number;
  season: number;
  kind: 'in' | 'out' | 'info' | 'win' | 'trophy' | 'loan';
  text: string;
}
export interface Offer {
  id: number;
  playerId: number;
  from: number;
  amount: number;
  step: number;
}
export interface Txn {
  season: number;
  step: number;
  text: string;
  amount: number;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  volume: number;
  defaultMode: 'watch' | 'highlights' | 'quick';
}

export interface GameState {
  v: number;
  seed: number;
  season: number;
  step: number;
  manager: string;
  userClub: number;
  clubs: Club[];
  players: Player[];
  tactics: Tactics;
  fixtures: Fixture[];
  nextFixtureId: number;
  steps: Step[];
  tables: TableRow[][];
  cup: { teams: number[]; round: number; winner: number | null };
  tourn: { teams: number[]; round: number; winner: number | null };
  balance: number;
  facilities: { training: number; stadium: number; youth: number };
  txns: Txn[];
  balanceHistory: number[];
  news: NewsItem[];
  newsId: number;
  offers: Offer[];
  offerId: number;
  trophies: { season: number; name: string; icon: string }[];
  achievements: Record<string, number>;
  history: { season: number; div: number; pos: number }[];
  cards: number[];
  friendlies: Fixture[];
  settings: Settings;
  /** the eternal neighbour club; derby matches against them feel bigger */
  rival?: number;
  /** this week's chairman challenge (absent on older saves) */
  challenge?: Challenge | null;
  /** Champions Cup progress (absent on older saves) */
  continental?: Continental | null;
  /** World Cup progress (absent on older saves) */
  worldcup?: WorldCup | null;
  /** kit patterns owned in the kit shop */
  kitOwned?: number[];
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  seasonSummary: SeasonSummary | null;
  /** set once the youth academy has its first group of players (absent on older saves) */
  academyOpen?: boolean;
  /** catalogue ids of the players signed from the server, so none is signed twice (absent on older saves) */
  serverSignings?: number[];
  /** catalogue ids already brought into this world (absent on older saves) */
  serverImported?: number[];
  /** the signed sponsor contract, if any (absent on older saves) */
  sponsor?: SponsorDeal | null;
  /** offers waiting on the Finance screen (absent on older saves) */
  sponsorOffers?: SponsorOffer[];
  /** id for the next sponsor offer */
  sponsorOfferId?: number;
  /** the season whose real-player catalogue this world carries (absent until the first sync) */
  catalogue?: { season: number; syncedAt: number; players: number };
  /** retired players honoured in the Trophy Room (absent on older saves) */
  legends?: Legend[];
  /** the challenge-mode scenario this career started with (absent on normal careers) */
  scenario?: { id: ScenarioId; season: number };
}

export interface SeasonSummary {
  season: number;
  div: number;
  pos: number;
  result: 'promoted' | 'relegated' | 'stay' | 'champion';
  prize: number;
  lines: string[];
}
