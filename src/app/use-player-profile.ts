import { useEffect, useState } from "react";
import { fetchProfile, type PlayerProfile } from "@/lib/chesscom/client";

/**
 * The profile is decoration: a failure must never stop the games from loading,
 * so errors are swallowed and the header keeps its placeholder.
 */
export function usePlayerProfile(username: string): PlayerProfile | null {
	const [profile, setProfile] = useState<PlayerProfile | null>(null);

	useEffect(() => {
		// An empty handle means "no player chosen yet": nothing to look up.
		if (username === "") return;

		const controller = new AbortController();
		fetchProfile(username, controller.signal)
			.then((next) => {
				if (!controller.signal.aborted) setProfile(next);
			})
			.catch(() => {
				// An aborted request must not clear a profile the next one loaded.
				if (!controller.signal.aborted) setProfile(null);
			});
		return () => controller.abort();
	}, [username]);

	return profile;
}
