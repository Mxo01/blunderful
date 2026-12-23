import { useCallback, useEffect, useState } from "react";
import { loadOpenings } from "@/lib/openings/dataset";
import type { Opening } from "@/lib/openings/types";

const GENERIC_LOAD_ERROR = "Could not load the openings dataset.";

export type OpeningsLoadState =
	| { status: "loading" }
	| { status: "error"; message: string }
	| { status: "ready"; openings: readonly Opening[] };

/** Loads the local openings dataset once, keeping loading and error states. */
export function useOpenings(): { state: OpeningsLoadState; retry: () => void } {
	const [state, setState] = useState<OpeningsLoadState>({ status: "loading" });
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		let active = true;
		loadOpenings()
			.then((dataset) => {
				if (active) setState({ status: "ready", openings: dataset.openings });
			})
			.catch((error: unknown) => {
				if (!active) return;
				setState({
					status: "error",
					message: error instanceof Error ? error.message : GENERIC_LOAD_ERROR
				});
			});
		return () => {
			active = false;
		};
	}, [attempt]);

	const retry = useCallback(() => {
		setState({ status: "loading" });
		setAttempt((count) => count + 1);
	}, []);

	return { state, retry };
}
