import { useCallback, useEffect, useRef, useState } from "react";
import { ChessComError } from "@/lib/chesscom/client";
import { syncGames, type SyncProgress } from "@/lib/chesscom/sync";
import type { Game } from "@/lib/chesscom/types";

export type SyncStatus = "loading" | "ready" | "error";

export interface GamesState {
	status: SyncStatus;
	games: Game[];
	error: string | null;
	progress: SyncProgress | null;
	refreshing: boolean;
	refresh: (force?: boolean) => void;
}

function describeError(error: unknown) {
	if (error instanceof ChessComError) return error.message;
	if (error instanceof DOMException && error.name === "AbortError") return "Cancelled.";
	return "Something went wrong while talking to chess.com.";
}

export function useGamesSync(username: string, months: number): GamesState {
	const [games, setGames] = useState<Game[]>([]);
	const [status, setStatus] = useState<SyncStatus>("loading");
	const [error, setError] = useState<string | null>(null);
	const [progress, setProgress] = useState<SyncProgress | null>(null);
	const [refreshing, setRefreshing] = useState(false);
	const runId = useRef(0);

	const run = useCallback(
		async (force: boolean, signal: AbortSignal) => {
			const id = runId.current + 1;
			runId.current = id;

			try {
				const result = await syncGames(username, {
					months,
					force,
					signal,
					onProgress: (next) => {
						if (runId.current === id) setProgress(next);
					}
				});
				if (runId.current !== id) return;
				setGames(result.games);
				setStatus("ready");
				setError(null);
				setProgress(null);
			} catch (caught) {
				if (runId.current !== id) return;
				setStatus("error");
				setError(describeError(caught));
				setProgress(null);
			}
		},
		[months, username]
	);

	useEffect(() => {
		// An empty handle means "no comparison chosen yet": nothing to fetch.
		if (username === "") return;

		const controller = new AbortController();
		void run(false, controller.signal);
		return () => controller.abort();
	}, [run, username]);

	const refresh = useCallback(
		(force = true) => {
			setRefreshing(true);
			setProgress(null);
			const controller = new AbortController();
			void run(force, controller.signal).finally(() => setRefreshing(false));
		},
		[run]
	);

	return { status, games, error, progress, refreshing, refresh };
}
