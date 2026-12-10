import type { GamesState } from "@/app/use-games";
import type { Game } from "@/lib/chesscom/types";

/** A fixed instant used by every fixture: no test depends on the wall clock. */
export const BASE_PLAYED_AT = Date.UTC(2025, 0, 10, 18, 30);
export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DEFAULT_REFRESH: GamesState["refresh"] = () => {};

export function makeGame(overrides: Partial<Game> = {}): Game {
	return {
		id: "game-1",
		url: "https://www.chess.com/game/live/1",
		playedAt: BASE_PLAYED_AT,
		timeClass: "blitz",
		timeControl: "300",
		rated: true,
		color: "white",
		outcome: "win",
		myRating: 1500,
		opponent: "Rival",
		opponentRating: 1480,
		myAccuracy: 82.5,
		opponentAccuracy: 79.4,
		opening: "Sicilian Defence Najdorf",
		eco: "B90",
		plyCount: 40,
		moves: ["e4", "c5", "Nf3"],
		customStart: false,
		termination: "Normal",
		flagged: false,
		secondsPerMove: 12.5,
		finalClock: 31,
		...overrides
	};
}

export function makeState(overrides: Partial<GamesState> = {}): GamesState {
	return {
		status: "ready",
		games: [],
		error: null,
		progress: null,
		refreshing: false,
		refresh: DEFAULT_REFRESH,
		...overrides
	};
}
