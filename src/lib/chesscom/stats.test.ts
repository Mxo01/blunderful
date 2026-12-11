import { describe, expect, it } from "vite-plus/test";
import type { Game, Outcome, TimeClass } from "./types";
import {
	accuracySeries,
	classBreakdown,
	classRatings,
	computeKpis,
	focusTimeClass,
	hourBuckets,
	monthlyAccuracy,
	monthlyRating,
	openingsBreakdown,
	pairMonthly,
	ratingSeries,
	scoreRate,
	timePressureBuckets,
	weekdayBuckets
} from "./stats";

const MINUTE_MS = 60_000;
/** A Monday, so the weekday mapping is easy to reason about. */
const BASE_TIME = new Date(2026, 0, 5, 12).getTime();

const game = (overrides: Partial<Game> = {}): Game => ({
	id: "game-1",
	url: "https://www.chess.com/game/live/1",
	playedAt: BASE_TIME,
	timeClass: "blitz",
	timeControl: "180+2",
	rated: true,
	color: "white",
	outcome: "win",
	myRating: 1500,
	opponent: "opponent",
	opponentRating: 1500,
	myAccuracy: null,
	opponentAccuracy: null,
	opening: null,
	eco: null,
	plyCount: 40,
	moves: [],
	customStart: false,
	termination: null,
	flagged: false,
	secondsPerMove: null,
	finalClock: null,
	...overrides
});

const withOutcome = (outcome: Outcome, minutesAfterBase: number, overrides: Partial<Game> = {}) =>
	game({ outcome, playedAt: BASE_TIME + minutesAfterBase * MINUTE_MS, ...overrides });

describe("scoreRate", () => {
	const cases: { name: string; outcomes: Outcome[]; expected: number }[] = [
		{ name: "no games", outcomes: [], expected: 0 },
		{ name: "only wins", outcomes: ["win", "win"], expected: 100 },
		{ name: "only losses", outcomes: ["loss", "loss"], expected: 0 },
		{ name: "only draws", outcomes: ["draw"], expected: 50 },
		{ name: "a mix", outcomes: ["win", "draw", "loss", "win"], expected: 62.5 }
	];

	it.each(cases)("scores $name as $expected", ({ outcomes, expected }) => {
		// GIVEN
		const games = outcomes.map((outcome, index) => withOutcome(outcome, index));
		const testSubject = scoreRate;

		// WHEN
		const result = testSubject(games);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("computeKpis", () => {
	it("returns zeroed kpis for an empty history", () => {
		// GIVEN
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toEqual({
			games: 0,
			wins: 0,
			losses: 0,
			draws: 0,
			winRate: 0,
			scoreRate: 0,
			firstPlayedAt: null,
			lastPlayedAt: null,
			avgOpponentRating: 0,
			bestWin: null,
			avgAccuracy: null,
			accuracyGames: 0,
			currentStreak: null,
			longestWinStreak: 0,
			peakRating: 0,
			flaggedLosses: 0,
			avgSecondsPerMove: null,
			tiltGames: 0,
			tiltScoreRate: null,
			baselineScoreRate: 0,
			activeDays: 0
		});
	});

	it("summarises a single win", () => {
		// GIVEN
		const only = game({
			myRating: 1550,
			opponent: "rival",
			opponentRating: 1600,
			url: "https://www.chess.com/game/live/9",
			myAccuracy: 80,
			secondsPerMove: 4
		});
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject([only]);

		// THEN
		expect(result).toMatchObject({
			games: 1,
			wins: 1,
			winRate: 100,
			scoreRate: 100,
			firstPlayedAt: BASE_TIME,
			lastPlayedAt: BASE_TIME,
			avgOpponentRating: 1600,
			bestWin: {
				opponent: "rival",
				rating: 1600,
				url: "https://www.chess.com/game/live/9",
				playedAt: BASE_TIME
			},
			avgAccuracy: 80,
			accuracyGames: 1,
			currentStreak: { kind: "win", count: 1 },
			longestWinStreak: 1,
			peakRating: 1550,
			avgSecondsPerMove: 4,
			activeDays: 1
		});
	});

	it("counts streaks, rates and the peak rating across a mixed history", () => {
		// GIVEN
		const history = [
			withOutcome("win", 0, { myRating: 1500, opponentRating: 1500 }),
			withOutcome("win", 10, { myRating: 1510, opponentRating: 2100 }),
			withOutcome("win", 20, { myRating: 1520, opponentRating: 1800 }),
			withOutcome("loss", 30, { myRating: 1515, opponentRating: 1600, flagged: true }),
			withOutcome("loss", 40, { myRating: 1512, opponentRating: 1600 })
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toMatchObject({
			games: 5,
			wins: 3,
			losses: 2,
			draws: 0,
			winRate: 60,
			scoreRate: 60,
			firstPlayedAt: BASE_TIME,
			lastPlayedAt: BASE_TIME + 40 * MINUTE_MS,
			avgOpponentRating: 1720,
			bestWin: { opponent: "opponent", rating: 2100 },
			currentStreak: { kind: "loss", count: 2 },
			longestWinStreak: 3,
			peakRating: 1520,
			flaggedLosses: 1,
			baselineScoreRate: 60,
			activeDays: 1
		});
	});

	it("keeps the longest win streak separate from the current one", () => {
		// GIVEN
		const history = [
			withOutcome("win", 0),
			withOutcome("win", 10),
			withOutcome("loss", 20),
			withOutcome("win", 30)
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.longestWinStreak).toBe(2);
		expect(result.currentStreak).toEqual({ kind: "win", count: 1 });
	});

	it("averages only the accuracies that exist", () => {
		// GIVEN
		const history = [
			withOutcome("win", 0, { myAccuracy: 80 }),
			withOutcome("loss", 10, { myAccuracy: null }),
			withOutcome("win", 20, { myAccuracy: 90 })
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.avgAccuracy).toBe(85);
		expect(result.accuracyGames).toBe(2);
	});

	it("averages only the seconds per move that exist", () => {
		// GIVEN
		const history = [
			withOutcome("win", 0, { secondsPerMove: 2 }),
			withOutcome("loss", 10, { secondsPerMove: null }),
			withOutcome("win", 20, { secondsPerMove: 6 })
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.avgSecondsPerMove).toBe(4);
	});

	it("counts games played right after a loss in the same session", () => {
		// GIVEN
		const history = [
			withOutcome("loss", 0),
			withOutcome("win", 10),
			withOutcome("win", 20),
			withOutcome("loss", 200),
			withOutcome("draw", 210)
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.tiltGames).toBe(2);
		expect(result.tiltScoreRate).toBe(75);
		expect(result.baselineScoreRate).toBe(50);
	});

	it("counts distinct active days", () => {
		// GIVEN
		const nextDay = BASE_TIME + 24 * 60 * MINUTE_MS;
		const history = [
			withOutcome("win", 0),
			withOutcome("loss", 30),
			game({ outcome: "win", playedAt: nextDay })
		];
		const testSubject = computeKpis;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.activeDays).toBe(2);
	});
});

describe("classRatings", () => {
	it("returns the newest rating for each time class", () => {
		// GIVEN
		const history = [
			game({ timeClass: "blitz", myRating: 1500, playedAt: BASE_TIME }),
			game({ timeClass: "blitz", myRating: 1600, playedAt: BASE_TIME + MINUTE_MS }),
			game({ timeClass: "rapid", myRating: 1400, playedAt: BASE_TIME })
		];
		const testSubject = classRatings;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toEqual({ blitz: 1600, rapid: 1400 });
	});

	it("returns no ratings for an empty history", () => {
		// GIVEN
		const testSubject = classRatings;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toEqual({});
	});
});

describe("focusTimeClass", () => {
	it("returns null when there are no games", () => {
		// GIVEN
		const testSubject = focusTimeClass;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toBeNull();
	});

	it("returns the class with the most games", () => {
		// GIVEN
		const history = [
			game({ timeClass: "bullet" }),
			game({ timeClass: "blitz" }),
			game({ timeClass: "blitz" }),
			game({ timeClass: "rapid" })
		];
		const testSubject = focusTimeClass;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toBe("blitz");
	});

	it("breaks a tie with the class seen first", () => {
		// GIVEN
		const history = [game({ timeClass: "rapid" }), game({ timeClass: "bullet" })];
		const testSubject = focusTimeClass;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toBe("rapid");
	});
});

describe("ratingSeries", () => {
	it("sorts by date and keeps a ten game moving average", () => {
		// GIVEN
		const ratings = [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010];
		const history = ratings.map((myRating, index) =>
			game({ myRating, playedAt: BASE_TIME + index * MINUTE_MS })
		);
		const testSubject = ratingSeries;

		// WHEN
		const result = testSubject([...history].reverse());

		// THEN
		expect(result).toHaveLength(ratings.length);
		expect(result[0]).toEqual({ at: BASE_TIME, rating: 1000, average: 1000 });
		expect(result[1]?.average).toBe(1001);
		expect(result[10]).toEqual({
			at: BASE_TIME + 10 * MINUTE_MS,
			rating: 1010,
			average: 1006
		});
	});

	it("filters by time class when one is given", () => {
		// GIVEN
		const history = [
			game({ timeClass: "blitz", myRating: 1500, playedAt: BASE_TIME }),
			game({ timeClass: "rapid", myRating: 1400, playedAt: BASE_TIME + MINUTE_MS })
		];
		const testSubject = ratingSeries;

		// WHEN
		const result = testSubject(history, "rapid");

		// THEN
		expect(result).toEqual([{ at: BASE_TIME + MINUTE_MS, rating: 1400, average: 1400 }]);
	});

	it("returns an empty series for an empty history", () => {
		// GIVEN
		const testSubject = ratingSeries;

		// WHEN
		const result = testSubject([], "blitz");

		// THEN
		expect(result).toEqual([]);
	});
});

describe("openingsBreakdown", () => {
	it("groups games by the first two words of the opening", () => {
		// GIVEN
		const history = [
			game({ opening: "Sicilian Defense Najdorf Variation", outcome: "win" }),
			game({ opening: "Sicilian Defense Dragon", outcome: "loss" }),
			game({ opening: "Sicilian Defense Classical", outcome: "draw" })
		];
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toEqual([
			{ name: "Sicilian Defense", games: 3, wins: 1, losses: 1, draws: 1, score: 50 }
		]);
	});

	it("groups games with no opening under a named bucket", () => {
		// GIVEN
		const history = [game({ opening: null, outcome: "win" })];
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result[0]?.name).toBe("Unknown opening");
	});

	it("sorts the rows by number of games", () => {
		// GIVEN
		const history = [
			game({ opening: "French Defense" }),
			game({ opening: "Italian Game" }),
			game({ opening: "Italian Game" }),
			game({ opening: "Sicilian Defense" }),
			game({ opening: "Sicilian Defense" }),
			game({ opening: "Sicilian Defense" })
		];
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.map((row) => row.name)).toEqual([
			"Sicilian Defense",
			"Italian Game",
			"French Defense"
		]);
	});

	it("folds the overflow into an Other row", () => {
		// GIVEN
		const history = [
			game({ opening: "Italian Game", outcome: "win" }),
			game({ opening: "Italian Game", outcome: "win" }),
			game({ opening: "French Defense", outcome: "loss" }),
			game({ opening: "Sicilian Defense", outcome: "draw" })
		];
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history, 1);

		// THEN
		expect(result).toEqual([
			{ name: "Italian Game", games: 2, wins: 2, losses: 0, draws: 0, score: 100 },
			{ name: "Other", games: 2, wins: 0, losses: 1, draws: 1, score: 0 }
		]);
	});

	it("keeps every row when the count is within the limit", () => {
		// GIVEN
		const history = [game({ opening: "Italian Game" }), game({ opening: "French Defense" })];
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history, 2);

		// THEN
		expect(result).toHaveLength(2);
		expect(result.map((row) => row.name)).not.toContain("Other");
	});

	it("folds the overflow at the default limit", () => {
		// GIVEN
		const names = Array.from({ length: 9 }, (_, index) => `Opening ${index} Line`);
		const history = names.map((opening) => game({ opening }));
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toHaveLength(9);
		expect(result[8]).toMatchObject({ name: "Other", games: 1 });
	});

	it("returns no rows for an empty history", () => {
		// GIVEN
		const testSubject = openingsBreakdown;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toEqual([]);
	});
});

describe("weekdayBuckets", () => {
	it("always returns the seven weekdays and maps Sunday to the last bucket", () => {
		// GIVEN
		const monday = new Date(2026, 0, 5, 12).getTime();
		const sunday = new Date(2026, 0, 11, 12).getTime();
		const history = [
			game({ playedAt: monday, outcome: "win" }),
			game({ playedAt: sunday, outcome: "loss" })
		];
		const testSubject = weekdayBuckets;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result.map((bucket) => bucket.label)).toEqual([
			"Mon",
			"Tue",
			"Wed",
			"Thu",
			"Fri",
			"Sat",
			"Sun"
		]);
		expect(result[0]).toEqual({ label: "Mon", games: 1, score: 100 });
		expect(result[6]).toEqual({ label: "Sun", games: 1, score: 0 });
		expect(result[1]).toEqual({ label: "Tue", games: 0, score: null });
	});

	it("returns only empty buckets for an empty history", () => {
		// GIVEN
		const testSubject = weekdayBuckets;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toHaveLength(7);
		expect(result.every((bucket) => bucket.games === 0 && bucket.score === null)).toBe(true);
	});
});

describe("hourBuckets", () => {
	it("returns all twenty four hours with the games in place", () => {
		// GIVEN
		const morning = new Date(2026, 0, 5, 9, 30).getTime();
		const evening = new Date(2026, 0, 5, 21, 15).getTime();
		const history = [
			game({ playedAt: morning, outcome: "win" }),
			game({ playedAt: evening, outcome: "draw" })
		];
		const testSubject = hourBuckets;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toHaveLength(24);
		expect(result[0]).toEqual({ label: "00", games: 0, score: null });
		expect(result[9]).toEqual({ label: "09", games: 1, score: 100 });
		expect(result[21]).toEqual({ label: "21", games: 1, score: 50 });
	});
});

describe("accuracySeries", () => {
	it("keeps the games with an accuracy, oldest first", () => {
		// GIVEN
		const history = [
			game({ playedAt: BASE_TIME + 2 * MINUTE_MS, myAccuracy: 70 }),
			game({ playedAt: BASE_TIME, myAccuracy: 60 }),
			game({ playedAt: BASE_TIME + MINUTE_MS, myAccuracy: null })
		];
		const testSubject = accuracySeries;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toEqual([
			{ at: BASE_TIME, accuracy: 60 },
			{ at: BASE_TIME + 2 * MINUTE_MS, accuracy: 70 }
		]);
	});

	it("returns an empty series when no accuracy is recorded", () => {
		// GIVEN
		const testSubject = accuracySeries;

		// WHEN
		const result = testSubject([game({ myAccuracy: null })]);

		// THEN
		expect(result).toEqual([]);
	});
});

describe("timePressureBuckets", () => {
	it("scores each non empty speed bucket", () => {
		// GIVEN
		const history = [
			game({ secondsPerMove: 2, outcome: "win" }),
			game({ secondsPerMove: 5, outcome: "loss" }),
			game({ secondsPerMove: 8, outcome: "draw" }),
			game({ secondsPerMove: 15, outcome: "win" }),
			game({ secondsPerMove: 30, outcome: "loss" })
		];
		const testSubject = timePressureBuckets;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toEqual([
			{ label: "< 3s", games: 1, score: 100 },
			{ label: "3–6s", games: 1, score: 0 },
			{ label: "6–10s", games: 1, score: 50 },
			{ label: "10–20s", games: 1, score: 100 },
			{ label: "> 20s", games: 1, score: 0 }
		]);
	});

	it("keeps a game on the 3 second boundary in the first bucket", () => {
		// GIVEN
		const testSubject = timePressureBuckets;

		// WHEN
		const result = testSubject([game({ secondsPerMove: 3 })]);

		// THEN
		expect(result).toEqual([{ label: "< 3s", games: 1, score: 100 }]);
	});

	it("drops the empty buckets", () => {
		// GIVEN
		const testSubject = timePressureBuckets;

		// WHEN
		const result = testSubject([game({ secondsPerMove: 2 }), game({ secondsPerMove: 30 })]);

		// THEN
		expect(result.map((bucket) => bucket.label)).toEqual(["< 3s", "> 20s"]);
	});

	it("returns no buckets when no clock was recorded", () => {
		// GIVEN
		const testSubject = timePressureBuckets;

		// WHEN
		const result = testSubject([game({ secondsPerMove: null })]);

		// THEN
		expect(result).toEqual([]);
	});
});

describe("classBreakdown", () => {
	const classes: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];

	it("returns the played classes in canonical order", () => {
		// GIVEN
		const history = [
			game({ timeClass: "daily", outcome: "loss" }),
			game({ timeClass: "blitz", outcome: "win" }),
			game({ timeClass: "blitz", outcome: "draw" })
		];
		const testSubject = classBreakdown;

		// WHEN
		const result = testSubject(history);

		// THEN
		expect(result).toEqual([
			{ timeClass: "blitz", games: 2, score: 75 },
			{ timeClass: "daily", games: 1, score: 0 }
		]);
	});

	it.each(classes)("keeps a single %s game", (timeClass) => {
		// GIVEN
		const testSubject = classBreakdown;

		// WHEN
		const result = testSubject([game({ timeClass })]);

		// THEN
		expect(result).toEqual([{ timeClass, games: 1, score: 100 }]);
	});

	it("returns no rows for an empty history", () => {
		// GIVEN
		const testSubject = classBreakdown;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toEqual([]);
	});
});

describe("monthlyRating", () => {
	it("averages the games of the same month and sorts by month", () => {
		// GIVEN three games: two in January, one in March
		const games = [
			game({ myRating: 1500, playedAt: Date.UTC(2026, 2, 4) }),
			game({ myRating: 1520, playedAt: Date.UTC(2026, 0, 20) }),
			game({ myRating: 1501, playedAt: Date.UTC(2026, 0, 2) })
		];
		const testSubject = monthlyRating;

		// WHEN the series is built
		const result = testSubject(games);

		// THEN each month is one average to one decimal, oldest first
		expect(result).toEqual([
			{ at: Date.UTC(2026, 0, 1), value: 1510.5 },
			{ at: Date.UTC(2026, 2, 1), value: 1500 }
		]);
	});

	it("returns an empty series for an empty history", () => {
		// GIVEN no games
		const testSubject = monthlyRating;

		// WHEN the series is built
		const result = testSubject([]);

		// THEN there is nothing to plot
		expect(result).toEqual([]);
	});
});

describe("monthlyAccuracy", () => {
	it("skips the games without an accuracy and averages the rest", () => {
		// GIVEN one game with accuracy and one without
		const games = [
			game({ myAccuracy: 80, playedAt: Date.UTC(2026, 0, 4) }),
			game({ myAccuracy: 90, playedAt: Date.UTC(2026, 0, 9) }),
			game({ myAccuracy: null, playedAt: Date.UTC(2026, 0, 12) })
		];
		const testSubject = monthlyAccuracy;

		// WHEN the series is built
		const result = testSubject(games);

		// THEN the month holds the average of the two reported values
		expect(result).toEqual([{ at: Date.UTC(2026, 0, 1), value: 85 }]);
	});
});

describe("pairMonthly", () => {
	it("keeps the union of the months and carries the last value forward", () => {
		// GIVEN two players with different months
		const mine = [
			{ at: Date.UTC(2026, 0, 1), value: 1500 },
			{ at: Date.UTC(2026, 1, 1), value: 1520 }
		];
		const theirs = [
			{ at: Date.UTC(2026, 1, 1), value: 1600 },
			{ at: Date.UTC(2026, 2, 1), value: 1610 }
		];
		const testSubject = pairMonthly;

		// WHEN the series are paired
		const result = testSubject(mine, theirs);

		// THEN every month appears once, sorted, and a missing month repeats the last value
		expect(result).toEqual([
			{ at: Date.UTC(2026, 0, 1), mine: 1500, theirs: null },
			{ at: Date.UTC(2026, 1, 1), mine: 1520, theirs: 1600 },
			{ at: Date.UTC(2026, 2, 1), mine: 1520, theirs: 1610 }
		]);
	});

	it("returns nothing when both sides are empty", () => {
		// GIVEN two empty series
		const testSubject = pairMonthly;

		// WHEN they are paired
		const result = testSubject([], []);

		// THEN there is no month to show
		expect(result).toEqual([]);
	});
});
