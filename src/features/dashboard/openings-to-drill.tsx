import { Lightbulb, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Game } from "@/lib/chesscom/types";
import { formatPercent } from "@/lib/format";
import { loadOpenings } from "@/lib/openings/dataset";
import {
	MIN_OPENING_GAMES,
	MIN_TOTAL_GAMES,
	recommendOpenings,
	type OpeningRecommendation,
	type OpeningSuggestion
} from "@/lib/openings/recommend";
import type { Opening } from "@/lib/openings/types";
import { cn } from "@/lib/utils";

const FALLBACK_LOAD_ERROR = "Could not load the openings library.";
const LOADING_ROWS = 3;

type DatasetState =
	| { status: "loading" }
	| { status: "ready"; openings: readonly Opening[] }
	| { status: "error"; message: string };

interface OpeningsToDrillProps {
	games: readonly Game[];
	className?: string;
}

/** Up to three weak openings from the synced games, each linking into the drill route. */
export function OpeningsToDrill({ games, className }: OpeningsToDrillProps) {
	const [dataset, setDataset] = useState<DatasetState>({ status: "loading" });
	const [attempt, setAttempt] = useState(0);
	const hasEnoughGames = games.length >= MIN_TOTAL_GAMES;

	useEffect(() => {
		// Below the threshold there is nothing to rank, so skip the dataset download.
		if (!hasEnoughGames) return;
		let active = true;
		loadOpenings()
			.then((loaded) => {
				if (active) setDataset({ status: "ready", openings: loaded.openings });
			})
			.catch((error: unknown) => {
				if (!active) return;
				setDataset({
					status: "error",
					message: error instanceof Error ? error.message : FALLBACK_LOAD_ERROR
				});
			});
		return () => {
			active = false;
		};
	}, [attempt, hasEnoughGames]);

	const recommendation = useMemo(
		() =>
			dataset.status === "ready" && hasEnoughGames
				? recommendOpenings(games, dataset.openings)
				: null,
		[games, dataset, hasEnoughGames]
	);

	return (
		<Card className={cn("gap-3 pt-4 pb-3", className)}>
			<CardHeader>
				<CardTitle className="flex items-center gap-1.5">
					<Target
						className="text-muted-foreground size-3.5"
						aria-hidden
					/>
					Openings to drill
				</CardTitle>
				<CardDescription>
					Ranked from the games synced here against the bundled openings library. Score is a win
					plus half a draw, so a draw is not a loss.
				</CardDescription>
			</CardHeader>
			<CardContent className="min-w-0">
				{hasEnoughGames ? (
					<>
						{dataset.status === "loading" ? <LoadingRows /> : null}
						{dataset.status === "error" ? (
							<LoadError
								message={dataset.message}
								onRetry={() => {
									setDataset({ status: "loading" });
									setAttempt((count) => count + 1);
								}}
							/>
						) : null}
						{recommendation ? <RecommendationBody recommendation={recommendation} /> : null}
					</>
				) : (
					<RecommendationBody
						recommendation={{ status: "too-few-games", totalGames: games.length }}
					/>
				)}
			</CardContent>
		</Card>
	);
}

function LoadingRows() {
	return (
		<output
			aria-label="Loading openings to drill"
			className="flex flex-col gap-2"
		>
			{Array.from({ length: LOADING_ROWS }, (_, index) => (
				<Skeleton
					key={index}
					className="h-12 w-full rounded-lg"
				/>
			))}
		</output>
	);
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
	return (
		<div className="flex flex-col items-start gap-2">
			<p className="text-xs font-medium">Could not load the openings library</p>
			<p className="text-muted-foreground text-[11px] leading-relaxed">{message}</p>
			<Button
				size="sm"
				variant="outline"
				onClick={onRetry}
				className="h-11 text-sm sm:h-8 sm:text-xs"
			>
				Try again
			</Button>
		</div>
	);
}

function RecommendationBody({ recommendation }: { recommendation: OpeningRecommendation }) {
	switch (recommendation.status) {
		case "too-few-games":
			return (
				<Notice
					title="Not enough games yet"
					body={`Only ${recommendation.totalGames} synced ${
						recommendation.totalGames === 1 ? "game" : "games"
					} so far; at least ${MIN_TOTAL_GAMES} are needed before a drill suggestion means anything.`}
				/>
			);
		case "no-match":
			return (
				<Notice
					title="Could not match your openings to the drill library"
					body="None of the opening names chess.com gave these games matched the bundled openings dataset, so there is nothing to suggest."
				/>
			);
		case "none-weak":
			return (
				<Notice
					title="Nothing weak to drill yet"
					body={`No opening is below an even score over at least ${MIN_OPENING_GAMES} games, so there is no weak line to pick out yet.`}
				/>
			);
		case "suggestions":
			return <SuggestionList suggestions={recommendation.suggestions} />;
	}
}

function Notice({ title, body }: { title: string; body: string }) {
	return (
		<div className="flex items-start gap-2.5 rounded-lg border border-dashed px-3 py-2.5">
			<Lightbulb
				className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
				aria-hidden
			/>
			<div className="min-w-0">
				<p className="text-xs font-medium">{title}</p>
				<p className="text-muted-foreground mt-0.5 text-[11px] leading-relaxed">{body}</p>
			</div>
		</div>
	);
}

function SuggestionList({ suggestions }: { suggestions: readonly OpeningSuggestion[] }) {
	return (
		<ul className="divide-border flex flex-col divide-y">
			{suggestions.map((suggestion) => (
				<li
					key={suggestion.opening.id}
					className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
				>
					<div className="min-w-0">
						<p className="text-xs leading-snug font-medium">{suggestion.opening.name}</p>
						<p className="text-muted-foreground num mt-1 text-[11px]">
							{formatPercent(suggestion.score, 0)} score · {suggestion.games}{" "}
							{suggestion.games === 1 ? "game" : "games"}
						</p>
					</div>
					<Button
						asChild
						size="sm"
						variant="outline"
						className="h-11 w-full text-sm sm:h-8 sm:w-fit sm:text-xs"
					>
						<Link
							to={`/learn/openings/drill?opening=${encodeURIComponent(suggestion.opening.id)}`}
							aria-label={`Drill ${suggestion.opening.name}`}
						>
							Drill
						</Link>
					</Button>
				</li>
			))}
		</ul>
	);
}
