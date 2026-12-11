import type { Game, Outcome, TimeClass } from "./types";

const SESSION_GAP_MS = 30 * 60 * 1000;
const MOVING_AVERAGE_WINDOW = 10;
const OPENING_CHART_LIMIT = 8;
const TIME_BUCKETS = [
	{ label: "< 3s", max: 3 },
	{ label: "3–6s", max: 6 },
	{ label: "6–10s", max: 10 },
	{ label: "10–20s", max: 20 },
	{ label: "> 20s", max: Number.POSITIVE_INFINITY }
];

export interface Streak {
	kind: Outcome;
	count: number;
}

export interface BestWin {
	opponent: string;
	rating: number;
	url: string;
	playedAt: number;
}

export interface Kpis {
	games: number;
	wins: number;
	losses: number;
	draws: number;
	winRate: number;
	scoreRate: number;
	firstPlayedAt: number | null;
	lastPlayedAt: number | null;
	avgOpponentRating: number;
	bestWin: BestWin | null;
	avgAccuracy: number | null;
	accuracyGames: number;
	currentStreak: Streak | null;
	longestWinStreak: number;
	peakRating: number;
	flaggedLosses: number;
	avgSecondsPerMove: number | null;
	tiltGames: number;
	tiltScoreRate: number | null;
	baselineScoreRate: number;
	activeDays: number;
}

export function scoreRate(games: Game[]) {
	if (games.length === 0) return 0;
	const wins = games.filter((game) => game.outcome === "win").length;
	const draws = games.filter((game) => game.outcome === "draw").length;
	return ((wins + draws / 2) / games.length) * 100;
}

function average(values: number[]) {
	if (values.length === 0) return null;
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function newestFirst(games: Game[]) {
	return [...games].sort((a, b) => b.playedAt - a.playedAt);
}

function oldestFirst(games: Game[]) {
	return [...games].sort((a, b) => a.playedAt - b.playedAt);
}

export function computeKpis(games: Game[]): Kpis {
	const sorted = oldestFirst(games);
	const wins = games.filter((game) => game.outcome === "win");
	const losses = games.filter((game) => game.outcome === "loss");
	const draws = games.filter((game) => game.outcome === "draw");
	const accuracies = games
		.map((game) => game.myAccuracy)
		.filter((value): value is number => value !== null);
	const perMove = games
		.map((game) => game.secondsPerMove)
		.filter((value): value is number => value !== null);

	let currentStreak: Streak | null = null;
	let streakKind: Outcome | null = null;
	let streakCount = 0;
	for (const game of [...sorted].reverse()) {
		if (streakKind === null) {
			streakKind = game.outcome;
			streakCount = 1;
			continue;
		}
		if (game.outcome !== streakKind) break;
		streakCount += 1;
	}
	if (streakKind) currentStreak = { kind: streakKind, count: streakCount };

	let longestWinStreak = 0;
	let run = 0;
	for (const game of sorted) {
		run = game.outcome === "win" ? run + 1 : 0;
		longestWinStreak = Math.max(longestWinStreak, run);
	}

	const bestWinGame = wins.reduce<Game | null>(
		(best, game) => (best === null || game.opponentRating > best.opponentRating ? game : best),
		null
	);

	const tiltGames = tiltBatches(sorted).filter((entry) => entry.afterLoss);
	const activeDays = new Set(games.map((game) => new Date(game.playedAt).toDateString())).size;

	return {
		games: games.length,
		wins: wins.length,
		losses: losses.length,
		draws: draws.length,
		winRate: games.length === 0 ? 0 : (wins.length / games.length) * 100,
		scoreRate: scoreRate(games),
		firstPlayedAt: sorted[0]?.playedAt ?? null,
		lastPlayedAt: sorted[sorted.length - 1]?.playedAt ?? null,
		avgOpponentRating: Math.round(average(games.map((game) => game.opponentRating)) ?? 0),
		bestWin: bestWinGame
			? {
					opponent: bestWinGame.opponent,
					rating: bestWinGame.opponentRating,
					url: bestWinGame.url,
					playedAt: bestWinGame.playedAt
				}
			: null,
		avgAccuracy: accuracies.length > 0 ? average(accuracies) : null,
		accuracyGames: accuracies.length,
		currentStreak,
		longestWinStreak,
		peakRating: games.length === 0 ? 0 : Math.max(...games.map((game) => game.myRating)),
		flaggedLosses: losses.filter((game) => game.flagged).length,
		avgSecondsPerMove: average(perMove),
		tiltGames: tiltGames.length,
		tiltScoreRate: tiltGames.length > 0 ? scoreRate(tiltGames.map((entry) => entry.game)) : null,
		baselineScoreRate: scoreRate(games),
		activeDays
	};
}

function tiltBatches(sorted: Game[]) {
	const entries: { game: Game; afterLoss: boolean }[] = [];
	for (const [index, game] of sorted.entries()) {
		const previous = sorted[index - 1];
		const sameSession =
			previous !== undefined && game.playedAt - previous.playedAt <= SESSION_GAP_MS;
		entries.push({ game, afterLoss: sameSession && previous?.outcome === "loss" });
	}
	return entries;
}

export function classRatings(games: Game[]) {
	const ratings: Partial<Record<TimeClass, number>> = {};
	for (const game of newestFirst(games)) {
		if (ratings[game.timeClass] === undefined) ratings[game.timeClass] = game.myRating;
	}
	return ratings;
}

/**
 * Mixing cadences on one rating line is meaningless (a 1500 blitz and a 900 daily
 * draw the same axis), so the overview picks the class with the most games.
 */
export function focusTimeClass(games: Game[]): TimeClass | null {
	const counts = new Map<TimeClass, number>();
	for (const game of games) {
		counts.set(game.timeClass, (counts.get(game.timeClass) ?? 0) + 1);
	}
	const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
	return ranked[0]?.[0] ?? null;
}

export interface RatingPoint {
	at: number;
	rating: number;
	average: number;
}

export function ratingSeries(games: Game[], timeClass?: TimeClass): RatingPoint[] {
	const filtered = timeClass ? games.filter((game) => game.timeClass === timeClass) : games;
	const sorted = oldestFirst(filtered);

	return sorted.map((game, index) => {
		const window = sorted.slice(Math.max(0, index - MOVING_AVERAGE_WINDOW + 1), index + 1);
		const ratings = window.map((point) => point.myRating);
		return {
			at: game.playedAt,
			rating: game.myRating,
			average: Math.round(ratings.reduce((sum, value) => sum + value, 0) / ratings.length)
		};
	});
}

export interface OpeningRow {
	name: string;
	games: number;
	wins: number;
	losses: number;
	draws: number;
	score: number;
}

function openingFamily(opening: string | null) {
	if (!opening) return "Unknown opening";
	const tokens = opening.split(" ");
	return tokens.slice(0, 2).join(" ");
}

export function openingsBreakdown(games: Game[], limit = OPENING_CHART_LIMIT): OpeningRow[] {
	const groups = new Map<string, Game[]>();
	for (const game of games) {
		const key = openingFamily(game.opening);
		const bucket = groups.get(key);
		if (bucket) bucket.push(game);
		else groups.set(key, [game]);
	}

	const rows = [...groups.entries()]
		.map(([name, list]) => ({
			name,
			games: list.length,
			wins: list.filter((game) => game.outcome === "win").length,
			losses: list.filter((game) => game.outcome === "loss").length,
			draws: list.filter((game) => game.outcome === "draw").length,
			score: scoreRate(list)
		}))
		.sort((a, b) => b.games - a.games);

	if (rows.length <= limit) return rows;

	const head = rows.slice(0, limit);
	const tail = rows.slice(limit);
	head.push({
		name: "Other",
		games: tail.reduce((sum, row) => sum + row.games, 0),
		wins: tail.reduce((sum, row) => sum + row.wins, 0),
		losses: tail.reduce((sum, row) => sum + row.losses, 0),
		draws: tail.reduce((sum, row) => sum + row.draws, 0),
		score: 0
	});
	return head;
}

export interface ScoreBucket {
	label: string;
	games: number;
	/** null when nothing was played there, so the performance line can break. */
	score: number | null;
}

function toBucket(label: string, list: Game[]): ScoreBucket {
	return { label, games: list.length, score: list.length === 0 ? null : scoreRate(list) };
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function weekdayBuckets(games: Game[]): ScoreBucket[] {
	const buckets: Game[][] = WEEKDAYS.map(() => []);
	for (const game of games) {
		const day = new Date(game.playedAt).getDay();
		const index = day === 0 ? 6 : day - 1;
		buckets[index]!.push(game);
	}

	return WEEKDAYS.map((label, index) => toBucket(label, buckets[index]!));
}

export function hourBuckets(games: Game[]): ScoreBucket[] {
	const buckets: Game[][] = Array.from({ length: 24 }, () => []);
	for (const game of games) {
		buckets[new Date(game.playedAt).getHours()]?.push(game);
	}

	// All 24 slots, empty ones included: a day with holes is still a day.
	return buckets.map((list, hour) => toBucket(String(hour).padStart(2, "0"), list));
}

export interface MonthlyPoint {
	at: number;
	value: number;
}

function monthlyAverage(games: Game[], pick: (game: Game) => number | null): MonthlyPoint[] {
	const buckets = new Map<number, { sum: number; count: number }>();

	for (const game of games) {
		const value = pick(game);
		if (value === null) continue;

		const date = new Date(game.playedAt);
		const at = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
		const bucket = buckets.get(at);
		if (bucket) {
			bucket.sum += value;
			bucket.count += 1;
		} else {
			buckets.set(at, { sum: value, count: 1 });
		}
	}

	return [...buckets.entries()]
		.sort(([a], [b]) => a - b)
		.map(([at, bucket]) => ({
			at,
			value: Math.round((bucket.sum / bucket.count) * 10) / 10
		}));
}

/** One average rating per calendar month, so two players can share an axis. */
export function monthlyRating(games: Game[]): MonthlyPoint[] {
	return monthlyAverage(games, (game) => game.myRating);
}

/** The same shape, for accuracy: only the games chess.com reports it on. */
export function monthlyAccuracy(games: Game[]): MonthlyPoint[] {
	return monthlyAverage(games, (game) => game.myAccuracy);
}

export interface ComparisonPoint {
	at: number;
	mine: number | null;
	theirs: number | null;
}

/**
 * Both series on one axis. A month without a game carries the last known value
 * forward: a rating does not vanish because you took a week off, and without
 * this the tooltip would show one line on half the points.
 */
export function pairMonthly(mine: MonthlyPoint[], theirs: MonthlyPoint[]): ComparisonPoint[] {
	const months = [
		...new Set([...mine.map((point) => point.at), ...theirs.map((point) => point.at)])
	].sort((a, b) => a - b);
	const mineByMonth = new Map(mine.map((point) => [point.at, point.value]));
	const theirsByMonth = new Map(theirs.map((point) => [point.at, point.value]));

	let lastMine: number | null = null;
	let lastTheirs: number | null = null;

	return months.map((at) => {
		const mineValue = mineByMonth.get(at);
		const theirsValue = theirsByMonth.get(at);
		if (mineValue !== undefined) lastMine = mineValue;
		if (theirsValue !== undefined) lastTheirs = theirsValue;

		return { at, mine: lastMine, theirs: lastTheirs };
	});
}

export interface AccuracyPoint {
	at: number;
	accuracy: number;
}

export function accuracySeries(games: Game[]): AccuracyPoint[] {
	return oldestFirst(games)
		.filter((game): game is Game & { myAccuracy: number } => game.myAccuracy !== null)
		.map((game) => ({ at: game.playedAt, accuracy: game.myAccuracy }));
}

export function timePressureBuckets(games: Game[]): ScoreBucket[] {
	const withClock = games.filter(
		(game): game is Game & { secondsPerMove: number } => game.secondsPerMove !== null
	);

	return TIME_BUCKETS.map((bucket, index) => {
		const previousMax = index === 0 ? 0 : TIME_BUCKETS[index - 1]!.max;
		const list = withClock.filter(
			(game) => game.secondsPerMove > previousMax && game.secondsPerMove <= bucket.max
		);
		return { label: bucket.label, games: list.length, score: scoreRate(list) };
	}).filter((bucket) => bucket.games > 0);
}

export interface ClassRow {
	timeClass: TimeClass;
	games: number;
	score: number;
}

export function classBreakdown(games: Game[]): ClassRow[] {
	const classes: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];
	return classes
		.map((timeClass) => {
			const list = games.filter((game) => game.timeClass === timeClass);
			return { timeClass, games: list.length, score: scoreRate(list) };
		})
		.filter((row) => row.games > 0);
}
