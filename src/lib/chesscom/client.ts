import type { RawGame } from "./types";

/**
 * chess.com answers 403 to any browser user agent, and a 403 carries no CORS
 * headers, so the browser reports it as a CORS failure. The app therefore talks
 * to a proxy that identifies itself properly: the Vite dev server locally, a
 * Worker in production (see worker/).
 */
const BASE = import.meta.env.VITE_CHESSCOM_BASE ?? "/chesscom";

/** chess.com asks for serial calls; parallel requests earn a 429. */
const REQUEST_GAP_MS = 300;
const MAX_ATTEMPTS = 3;

export class ChessComError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = "ChessComError";
		this.status = status;
	}
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
	let lastError: Error = new ChessComError("Request failed", 0);

	for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
		const response = await fetch(`${BASE}${path}`, { signal });

		if (response.ok) return (await response.json()) as T;

		if (response.status === 404) {
			throw new ChessComError("No player with that username on chess.com.", 404);
		}

		if (response.status !== 429 && response.status < 500) {
			throw new ChessComError(`chess.com replied ${response.status}.`, response.status);
		}

		lastError = new ChessComError(
			response.status === 429
				? "chess.com is rate limiting us. Try again in a minute."
				: "chess.com is having a bad day. Try again in a minute.",
			response.status
		);

		if (attempt < MAX_ATTEMPTS) await wait(REQUEST_GAP_MS * 2 ** attempt);
	}

	throw lastError;
}

export interface PlayerProfile {
	username: string;
	name: string | null;
	title: string | null;
	avatar: string | null;
}

/**
 * Chess.com answers a mixed-case handle with a 301 to the lowercase URL, and the
 * browser follows that redirect straight to api.chess.com, where it has no CORS
 * headers. Always ask for the canonical lowercase form.
 */
const handle = (username: string) => encodeURIComponent(username.toLowerCase());

export async function fetchProfile(username: string, signal?: AbortSignal): Promise<PlayerProfile> {
	const data = await getJson<{
		username: string;
		name?: string;
		title?: string;
		avatar?: string;
	}>(`/player/${handle(username)}`, signal);

	return {
		username: data.username,
		name: data.name ?? null,
		title: data.title ?? null,
		avatar: data.avatar ?? null
	};
}

export function monthKeyFromArchive(archiveUrl: string) {
	const match = /\/(\d{4})\/(\d{2})$/.exec(archiveUrl);
	return match ? `${match[1]}-${match[2]}` : null;
}

/** Returns month keys (`2026-09`), oldest first, exactly as the API orders them. */
export async function fetchArchives(username: string, signal?: AbortSignal) {
	const data = await getJson<{ archives: string[] }>(
		`/player/${handle(username)}/games/archives`,
		signal
	);
	return data.archives.map(monthKeyFromArchive).filter((month): month is string => month !== null);
}

export async function fetchMonth(username: string, month: string, signal?: AbortSignal) {
	const [year, monthNumber] = month.split("-");
	const data = await getJson<{ games: RawGame[] }>(
		`/player/${handle(username)}/games/${year}/${monthNumber}`,
		signal
	);
	return data.games;
}

export function currentMonthKey(now = new Date()) {
	return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}
