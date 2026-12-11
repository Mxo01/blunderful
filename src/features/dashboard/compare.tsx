import { X } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { useGamesSync } from "@/app/use-games";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { computeKpis, monthlyRating, pairMonthly, type Kpis } from "@/lib/chesscom/stats";
import type { Game, TimeClass } from "@/lib/chesscom/types";
import { formatDecimal, formatPercent, timeClassLabel } from "@/lib/format";
import { CompareChart } from "./charts";

const SYNCED_MONTHS = 12;
const EMPTY_USERNAME = "Type a chess.com username to compare with.";

interface Row {
	label: string;
	mine: string;
	theirs: string;
}

const percent = (value: number) => formatPercent(value);
const decimal = (value: number | null, digits = 1) =>
	value === null ? "n/a" : formatDecimal(value, digits);
const seconds = (value: number | null) => (value === null ? "n/a" : `${formatDecimal(value, 1)}s`);

/** The comparison is plain rows so a failure in one metric never hides the others. */
export function comparisonRows(
	mine: Kpis,
	theirs: Kpis,
	mineRating: number | null,
	theirRating: number | null
): Row[] {
	return [
		{ label: "Games", mine: String(mine.games), theirs: String(theirs.games) },
		{ label: "Win rate", mine: percent(mine.winRate), theirs: percent(theirs.winRate) },
		{ label: "Score", mine: percent(mine.scoreRate), theirs: percent(theirs.scoreRate) },
		{ label: "Rating", mine: decimal(mineRating, 0), theirs: decimal(theirRating, 0) },
		{ label: "Peak rating", mine: String(mine.peakRating), theirs: String(theirs.peakRating) },
		{
			label: "Average opponent",
			mine: String(mine.avgOpponentRating),
			theirs: String(theirs.avgOpponentRating)
		},
		{
			label: "Accuracy",
			mine: decimal(mine.avgAccuracy),
			theirs: decimal(theirs.avgAccuracy)
		},
		{
			label: "Lost on time",
			mine: String(mine.flaggedLosses),
			theirs: String(theirs.flaggedLosses)
		},
		{
			label: "Time per move",
			mine: seconds(mine.avgSecondsPerMove),
			theirs: seconds(theirs.avgSecondsPerMove)
		}
	];
}

interface CompareBarProps {
	onCompare: (username: string) => void;
}

/** One field, Enter to submit: the same shape as the landing form. */
export function CompareBar({ onCompare }: CompareBarProps) {
	const [value, setValue] = useState("");
	const [error, setError] = useState("");

	function submit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const username = value.trim().replace(/^@+/, "").trim();

		if (!username) {
			setError(EMPTY_USERNAME);
			return;
		}

		setError("");
		onCompare(username);
	}

	return (
		<form
			noValidate
			onSubmit={submit}
			aria-label="Compare with another player"
			className="flex flex-col gap-1.5"
		>
			<div className="flex items-center gap-2">
				<label
					htmlFor="compare-with"
					className="text-muted-foreground text-[11px] whitespace-nowrap"
				>
					Compare with
				</label>
				<Input
					id="compare-with"
					name="compare"
					value={value}
					onChange={(event) => {
						setValue(event.target.value);
						if (error) setError("");
					}}
					placeholder="chess.com username"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					enterKeyHint="search"
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? "compare-error" : undefined}
					className="h-8 w-44 text-base sm:text-xs"
				/>
			</div>
			{error ? (
				<p
					id="compare-error"
					role="alert"
					className="text-danger text-[11px]"
				>
					{error}
				</p>
			) : null}
		</form>
	);
}

interface CompareSectionProps {
	rival: string;
	me: string;
	myGames: Game[];
	filter: TimeClass | "all";
	onClear: () => void;
}

export function CompareSection({ rival, me, myGames, filter, onClear }: CompareSectionProps) {
	const state = useGamesSync(rival, SYNCED_MONTHS);
	const scope = filter === "all" ? "All cadences" : timeClassLabel(filter);

	if (state.status === "loading") {
		return (
			<Card>
				<CardHeader>
					<CardTitle>Compared with {rival}</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<Skeleton className="h-5 w-40" />
					<Skeleton className="h-32 w-full" />
				</CardContent>
			</Card>
		);
	}

	if (state.status === "error") {
		return (
			<Card>
				<CardHeader className="flex-row items-center justify-between gap-2">
					<CardTitle>Compared with {rival}</CardTitle>
					<ClearButton onClick={onClear} />
				</CardHeader>
				<CardContent>
					<EmptyState
						title="Could not read that player"
						body={state.error}
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => state.refresh(true)}
							>
								Try again
							</Button>
						}
					/>
				</CardContent>
			</Card>
		);
	}

	const theirGames =
		filter === "all" ? state.games : state.games.filter((game) => game.timeClass === filter);

	if (state.games.length === 0) {
		return (
			<Card>
				<CardHeader className="flex-row items-center justify-between gap-2">
					<CardTitle>Compared with {rival}</CardTitle>
					<ClearButton onClick={onClear} />
				</CardHeader>
				<CardContent>
					<EmptyState
						title="No games found"
						body={`${rival} has no finished games in the last twelve months.`}
					/>
				</CardContent>
			</Card>
		);
	}

	const mineKpis = computeKpis(myGames);
	const theirKpis = computeKpis(theirGames);
	const rows = comparisonRows(
		mineKpis,
		theirKpis,
		myGames[0]?.myRating ?? null,
		theirGames[0]?.myRating ?? null
	);
	const points = pairMonthly(monthlyRating(myGames), monthlyRating(theirGames));

	return (
		<Card>
			<CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
				<div className="flex flex-col gap-0.5">
					<CardTitle>Compared with {rival}</CardTitle>
					<p className="text-muted-foreground text-[11px]">
						{scope}, last {SYNCED_MONTHS} months of games played
					</p>
				</div>
				<ClearButton onClick={onClear} />
			</CardHeader>
			<CardContent className="grid gap-4 md:grid-cols-2">
				<table className="w-full text-xs">
					<caption className="sr-only">
						{me} against {rival}
					</caption>
					<thead>
						<tr className="text-muted-foreground text-left">
							<th
								scope="col"
								className="py-1.5 font-medium"
							>
								&nbsp;
							</th>
							<th
								scope="col"
								className="py-1.5 text-right font-medium"
							>
								{me}
							</th>
							<th
								scope="col"
								className="py-1.5 text-right font-medium"
							>
								{rival}
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row) => (
							<tr
								key={row.label}
								className="border-border border-t"
							>
								<th
									scope="row"
									className="text-muted-foreground py-1.5 text-left font-normal"
								>
									{row.label}
								</th>
								<td className="num py-1.5 text-right">{row.mine}</td>
								<td className="num py-1.5 text-right font-medium">{row.theirs}</td>
							</tr>
						))}
					</tbody>
				</table>

				<div className="flex min-w-0 flex-col gap-1">
					<p className="text-muted-foreground text-[11px]">Monthly average rating</p>
					<CompareChart
						points={points}
						mineLabel={me}
						theirsLabel={rival}
					/>
				</div>
			</CardContent>
		</Card>
	);
}

function ClearButton({ onClick }: { onClick: () => void }) {
	return (
		<Button
			variant="ghost"
			size="sm"
			onClick={onClick}
		>
			<X
				className="size-3.5"
				aria-hidden
			/>
			Clear
		</Button>
	);
}
