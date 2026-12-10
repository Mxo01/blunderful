import type { Game } from "./chesscom/types";

export const LICHESS_ANALYSIS = "https://lichess.org/analysis/pgn/";
// Lichess answers 414 well before this, but the point is a link that always works.
const MAX_URL_LENGTH = 1800;

/**
 * The analysis board can be built from the move list, no import and no API call.
 * Every SAN token is encoded on its own: a mating `#` would otherwise start the
 * fragment and silently truncate the game, and `+` would decode as a space.
 * Returns null when the game cannot be expressed as a link.
 */
export function lichessAnalysisUrl(moves: string[], ply = moves.length): string | null {
	if (moves.length === 0) return null;
	const encoded = moves.map((move) => encodeURIComponent(move)).join("_");
	const href = `${LICHESS_ANALYSIS}${encoded}#${ply}`;
	return href.length > MAX_URL_LENGTH ? null : href;
}

export interface AnalysisLink {
	href: string;
	direct: boolean;
}

export function analysisLink(game: Game): AnalysisLink {
	// A custom starting position cannot be expressed by a move list alone: the
	// board would open in the wrong position, so send the reader to chess.com.
	if (game.customStart) return { href: game.url, direct: false };

	const href = lichessAnalysisUrl(game.moves, game.plyCount);
	return href ? { href, direct: true } : { href: game.url, direct: false };
}
