export type Color = "white" | "black";
export type Outcome = "win" | "loss" | "draw";
export type TimeClass = "bullet" | "blitz" | "rapid" | "daily";

export interface RawPlayer {
	rating: number;
	result: string;
	username: string;
	uuid?: string;
}

export interface RawGame {
	url: string;
	pgn: string;
	time_control: string;
	end_time: number;
	rated: boolean;
	uuid: string;
	time_class: string;
	rules: string;
	white: RawPlayer;
	black: RawPlayer;
	accuracies?: { white: number; black: number };
}

export interface RawArchives {
	archives: string[];
}

export interface RawGames {
	games: RawGame[];
}

export interface Game {
	id: string;
	url: string;
	playedAt: number;
	timeClass: TimeClass;
	timeControl: string;
	rated: boolean;
	color: Color;
	outcome: Outcome;
	myRating: number;
	opponent: string;
	opponentRating: number;
	myAccuracy: number | null;
	opponentAccuracy: number | null;
	opening: string | null;
	eco: string | null;
	plyCount: number;
	moves: string[];
	/** True when the game did not start from the standard position (chess.com `SetUp`). */
	customStart: boolean;
	termination: string | null;
	flagged: boolean;
	secondsPerMove: number | null;
	finalClock: number | null;
}

export const RESULT_CODES = {
	win: ["win"],
	draw: [
		"agreed",
		"repetition",
		"stalemate",
		"insufficient",
		"50move",
		"timevsinsufficient",
		"kingofthehill",
		"threecheck",
		"bughousepartnerlose"
	]
} as const;
