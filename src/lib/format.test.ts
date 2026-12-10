import { describe, expect, it, vi } from "vite-plus/test";
import type { Game } from "./chesscom/types";
import {
	formatClock,
	formatDate,
	formatDayMonth,
	formatDecimal,
	formatMonthYear,
	formatPercent,
	formatSigned,
	formatTime,
	opponentLabel,
	relativeDays,
	resultLabel,
	timeClassLabel
} from "./format";

const DAY_MS = 86_400_000;

/** Local-time timestamp keeps the assertions independent from the runner timezone. */
const localTimestamp = (year: number, monthIndex: number, day: number, hour = 0, minute = 0) =>
	new Date(year, monthIndex, day, hour, minute).getTime();

const game = (overrides: Partial<Game> = {}): Game => ({
	id: "game-1",
	url: "https://www.chess.com/game/live/1",
	playedAt: localTimestamp(2026, 0, 15),
	timeClass: "blitz",
	timeControl: "180+2",
	rated: true,
	color: "white",
	outcome: "win",
	myRating: 1500,
	opponent: "Hikaru",
	opponentRating: 3200,
	myAccuracy: null,
	opponentAccuracy: null,
	opening: null,
	eco: null,
	plyCount: 0,
	moves: [],
	customStart: false,
	termination: null,
	flagged: false,
	secondsPerMove: null,
	finalClock: null,
	...overrides
});

describe("formatDate", () => {
	it("formats a timestamp as a short day, month and year date", () => {
		// GIVEN
		const testSubject = formatDate;

		// WHEN
		const result = testSubject(localTimestamp(2026, 0, 15));

		// THEN
		expect(result).toBe("15 Jan 26");
	});
});

describe("formatDayMonth", () => {
	it("formats a timestamp as a short day and month", () => {
		// GIVEN
		const testSubject = formatDayMonth;

		// WHEN
		const result = testSubject(localTimestamp(2026, 0, 15));

		// THEN
		expect(result).toBe("15 Jan");
	});
});

describe("formatMonthYear", () => {
	it("formats a timestamp as a short month and year", () => {
		// GIVEN
		const testSubject = formatMonthYear;

		// WHEN
		const result = testSubject(localTimestamp(2026, 0, 15));

		// THEN
		expect(result).toBe("Jan 26");
	});
});

describe("formatTime", () => {
	it("formats a timestamp as hours and minutes", () => {
		// GIVEN
		const testSubject = formatTime;

		// WHEN
		const result = testSubject(localTimestamp(2026, 0, 15, 14, 5));

		// THEN
		expect(result).toBe("14:05");
	});
});

describe("relativeDays", () => {
	const now = localTimestamp(2026, 0, 31, 12);

	const cases: { name: string; daysAgo: number; expected: string }[] = [
		{ name: "the same instant", daysAgo: 0, expected: "today" },
		{ name: "a future instant", daysAgo: -3, expected: "today" },
		{ name: "one day ago", daysAgo: 1, expected: "yesterday" },
		{ name: "several days ago", daysAgo: 5, expected: "5 days ago" },
		{ name: "the last day before a month", daysAgo: 29, expected: "29 days ago" },
		{ name: "exactly one month", daysAgo: 30, expected: "a month ago" },
		{ name: "several months ago", daysAgo: 61, expected: "2 months ago" }
	];

	it.each(cases)("describes $name as $expected", ({ daysAgo, expected }) => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(now);
		const testSubject = relativeDays;

		// WHEN
		const result = testSubject(now - daysAgo * DAY_MS);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("formatPercent", () => {
	const cases: {
		name: string;
		value: number | null;
		digits?: number;
		expected: string;
	}[] = [
		{ name: "a missing value", value: null, expected: "n/a" },
		{ name: "a non numeric value", value: Number.NaN, expected: "n/a" },
		{ name: "a whole value", value: 46.4, expected: "46%" },
		{ name: "a decimal value", value: 46.44, digits: 1, expected: "46.4%" },
		{ name: "zero decimals requested", value: 12.6, digits: 0, expected: "13%" }
	];

	it.each(cases)("formats $name as $expected", ({ value, digits, expected }) => {
		// GIVEN
		const testSubject = formatPercent;

		// WHEN
		const result = testSubject(value, digits);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("formatSigned", () => {
	const cases: { name: string; value: number; expected: string }[] = [
		{ name: "zero", value: 0, expected: "0" },
		{ name: "a positive value", value: 5, expected: "+5" },
		{ name: "a negative value", value: -5, expected: "-5" },
		{ name: "a positive fraction", value: 2.6, expected: "+3" },
		{ name: "a negative fraction", value: -2.6, expected: "-3" }
	];

	it.each(cases)("formats $name as $expected", ({ value, expected }) => {
		// GIVEN
		const testSubject = formatSigned;

		// WHEN
		const result = testSubject(value);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("formatDecimal", () => {
	const cases: {
		name: string;
		value: number | null;
		digits?: number;
		expected: string;
	}[] = [
		{ name: "a missing value", value: null, expected: "n/a" },
		{ name: "a non numeric value", value: Number.NaN, expected: "n/a" },
		{ name: "the default precision", value: 3.14159, expected: "3.1" },
		{ name: "no decimals requested", value: 3.14159, digits: 0, expected: "3" },
		{ name: "two decimals requested", value: 3.14159, digits: 2, expected: "3.14" }
	];

	it.each(cases)("formats $name as $expected", ({ value, digits, expected }) => {
		// GIVEN
		const testSubject = formatDecimal;

		// WHEN
		const result = testSubject(value, digits);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("formatClock", () => {
	const cases: { name: string; seconds: number | null; expected: string }[] = [
		{ name: "a missing clock", seconds: null, expected: "n/a" },
		{ name: "a negative clock", seconds: -1, expected: "n/a" },
		{ name: "zero seconds", seconds: 0, expected: "0:00" },
		{ name: "seconds below a minute", seconds: 9, expected: "0:09" },
		{ name: "a minute and a half", seconds: 90, expected: "1:30" },
		{ name: "the last second under an hour", seconds: 3599, expected: "59:59" }
	];

	it.each(cases)("formats $name as $expected", ({ seconds, expected }) => {
		// GIVEN
		const testSubject = formatClock;

		// WHEN
		const result = testSubject(seconds);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("opponentLabel", () => {
	it("joins the opponent name and rating", () => {
		// GIVEN
		const testSubject = opponentLabel;

		// WHEN
		const result = testSubject(game({ opponent: "Hikaru", opponentRating: 3200 }));

		// THEN
		expect(result).toBe("Hikaru (3200)");
	});
});

describe("resultLabel", () => {
	const cases: {
		name: string;
		outcome: Game["outcome"];
		flagged: boolean;
		expected: string;
	}[] = [
		{ name: "a win", outcome: "win", flagged: false, expected: "Won" },
		{ name: "a flagged loss", outcome: "loss", flagged: true, expected: "Flagged" },
		{ name: "a plain loss", outcome: "loss", flagged: false, expected: "Lost" },
		{ name: "a draw", outcome: "draw", flagged: false, expected: "Drawn" }
	];

	it.each(cases)("labels $name as $expected", ({ outcome, flagged, expected }) => {
		// GIVEN
		const testSubject = resultLabel;

		// WHEN
		const result = testSubject(game({ outcome, flagged }));

		// THEN
		expect(result).toBe(expected);
	});
});

describe("timeClassLabel", () => {
	const cases: { name: string; timeClass: Game["timeClass"]; expected: string }[] = [
		{ name: "bullet", timeClass: "bullet", expected: "Bullet" },
		{ name: "blitz", timeClass: "blitz", expected: "Blitz" },
		{ name: "rapid", timeClass: "rapid", expected: "Rapid" },
		{ name: "daily", timeClass: "daily", expected: "Daily" }
	];

	it.each(cases)("capitalises $name", ({ timeClass, expected }) => {
		// GIVEN
		const testSubject = timeClassLabel;

		// WHEN
		const result = testSubject(timeClass);

		// THEN
		expect(result).toBe(expected);
	});
});
