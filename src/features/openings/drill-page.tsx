import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { findOpening } from "@/lib/openings/dataset";
import type { Opening, OpeningSide } from "@/lib/openings/types";
import { DrillRunner } from "./drill-runner";
import { OpeningsError, OpeningsLoading } from "./states";
import { useOpenings } from "./use-openings";

const BACK_LINK_CLASS =
	"focus-ring text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm font-medium transition-colors sm:min-h-0 sm:text-xs";

interface DrillSession {
	opening: Opening;
	side: OpeningSide;
	runKey: number;
}

function firstSession(
	openings: readonly Opening[],
	requestedId: string | null
): DrillSession | null {
	const requested = requestedId ? findOpening(openings, requestedId) : undefined;
	const opening = requested ?? openings[0];
	return opening ? { opening, side: "white", runKey: 0 } : null;
}

/** Next opening in dataset order, wrapping to the first after the last. */
function followingOpening(openings: readonly Opening[], current: Opening): Opening | null {
	const index = openings.findIndex((opening) => opening.id === current.id);
	const next = openings[(index + 1) % openings.length];
	return next ?? null;
}

function NoOpeningsState() {
	return (
		<EmptyState
			title="No openings available"
			body="The openings dataset has no lines to drill yet."
			action={
				<Button
					asChild
					className="h-11 text-sm sm:h-9"
				>
					<Link to="/learn/openings">Browse openings</Link>
				</Button>
			}
		/>
	);
}

function DrillSessionView({
	openings,
	requestedId
}: {
	openings: readonly Opening[];
	requestedId: string | null;
}) {
	const [session, setSession] = useState<DrillSession | null>(() =>
		firstSession(openings, requestedId)
	);

	if (session === null) return <NoOpeningsState />;

	return (
		<DrillRunner
			key={`${session.opening.id}:${session.side}:${session.runKey}`}
			opening={session.opening}
			openings={openings}
			side={session.side}
			onSideChange={(nextSide) => {
				if (nextSide === session.side) return;
				setSession({ ...session, side: nextSide });
			}}
			onNextOpening={() => {
				const next = followingOpening(openings, session.opening);
				setSession(next ? { opening: next, side: session.side, runKey: session.runKey + 1 } : null);
			}}
			onDrillAgain={() => setSession({ ...session, runKey: session.runKey + 1 })}
		/>
	);
}

export function OpeningsDrillPage() {
	const { state, retry } = useOpenings();
	const [searchParams] = useSearchParams();
	const requestedId = searchParams.get("opening");

	return (
		<div className="flex min-h-dvh flex-col">
			<TopBar />
			<main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:py-8">
				<div className="flex flex-col gap-4 sm:gap-6">
					<Reveal>
						<Link
							to="/learn/openings"
							className={BACK_LINK_CLASS}
						>
							<ArrowLeft
								className="size-4 sm:size-3.5"
								aria-hidden
							/>
							Back to openings
						</Link>
					</Reveal>

					{state.status === "loading" ? <OpeningsLoading /> : null}
					{state.status === "error" ? (
						<OpeningsError
							message={state.message}
							onRetry={retry}
						/>
					) : null}
					{state.status === "ready" ? (
						<DrillSessionView
							openings={state.openings}
							requestedId={requestedId}
						/>
					) : null}
				</div>
			</main>
		</div>
	);
}
