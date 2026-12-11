import { ArrowRight, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useGamesSync } from "@/app/use-games";
import { ClearableSelect } from "@/components/app/clearable-select";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
	SheetTrigger
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TIME_CLASS_ICON } from "@/components/app/time-class-icon";
import { computeKpis, monthlyAccuracy, monthlyRating, pairMonthly } from "@/lib/chesscom/stats";
import type { Game, TimeClass } from "@/lib/chesscom/types";
import { formatDecimal, formatPercent, timeClassLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CompareChart } from "./charts";

const SYNCED_MONTHS = 12;
const EMPTY_USERNAME = "Type a chess.com username to compare with.";
const CLASSES: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];
const NO_FILTER = "all";

export type Scope = TimeClass | typeof NO_FILTER;

type Better = "mine" | "theirs" | null;

export interface ComparisonRow {
	label: string;
	mine: string;
	theirs: string;
	better: Better;
}

const percent = (value: number) => formatPercent(value);
const decimal = (value: number | null, digits = 1) =>
	value === null ? "n/a" : formatDecimal(value, digits);

function verdict(
	mine: number | null,
	theirs: number | null,
	direction: "higher" | "lower"
): Better {
	if (mine === null || theirs === null || mine === theirs) return null;
	const mineWins = direction === "higher" ? mine > theirs : mine < theirs;
	return mineWins ? "mine" : "theirs";
}

/**
 * The rows are ordered by how much they say: the metrics with a verdict first,
 * then the ones that only give context.
 */
export function comparisonRows(
	mine: ReturnType<typeof computeKpis>,
	theirs: ReturnType<typeof computeKpis>,
	mineRating: number | null,
	theirRating: number | null
): ComparisonRow[] {
	return [
		{
			label: "Win rate",
			mine: percent(mine.winRate),
			theirs: percent(theirs.winRate),
			better: verdict(mine.winRate, theirs.winRate, "higher")
		},
		{
			label: "Score",
			mine: percent(mine.scoreRate),
			theirs: percent(theirs.scoreRate),
			better: verdict(mine.scoreRate, theirs.scoreRate, "higher")
		},
		{
			label: "Rating",
			mine: decimal(mineRating, 0),
			theirs: decimal(theirRating, 0),
			better: verdict(mineRating, theirRating, "higher")
		},
		{
			label: "Peak rating",
			mine: String(mine.peakRating),
			theirs: String(theirs.peakRating),
			better: verdict(mine.peakRating, theirs.peakRating, "higher")
		},
		{
			label: "Accuracy",
			mine: decimal(mine.avgAccuracy),
			theirs: decimal(theirs.avgAccuracy),
			better: verdict(mine.avgAccuracy, theirs.avgAccuracy, "higher")
		},
		{
			label: "Lost on time",
			mine: String(mine.flaggedLosses),
			theirs: String(theirs.flaggedLosses),
			better: verdict(mine.flaggedLosses, theirs.flaggedLosses, "lower")
		},
		{ label: "Games", mine: String(mine.games), theirs: String(theirs.games), better: null },
		{
			label: "Average opponent",
			mine: String(mine.avgOpponentRating),
			theirs: String(theirs.avgOpponentRating),
			better: null
		},
		{
			label: "Time per move",
			mine:
				decimal(mine.avgSecondsPerMove) === "n/a"
					? "n/a"
					: `${formatDecimal(mine.avgSecondsPerMove, 1)}s`,
			theirs:
				decimal(theirs.avgSecondsPerMove) === "n/a"
					? "n/a"
					: `${formatDecimal(theirs.avgSecondsPerMove, 1)}s`,
			better: null
		}
	];
}

interface CompareFormProps {
	onCompare: (username: string) => void;
}

export function CompareForm({ onCompare }: CompareFormProps) {
	const [value, setValue] = useState("");
	const [error, setError] = useState("");
	const hasValue = value.trim().length > 0;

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
			<div className="relative">
				<label
					htmlFor="compare-with"
					className="sr-only"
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
					className="h-10 pr-10 text-base sm:text-sm"
				/>
				<ArrowRight
					aria-hidden
					className={cn(
						"text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 transition duration-200 motion-reduce:transition-none",
						hasValue ? "translate-x-0 opacity-100" : "translate-x-1 opacity-0"
					)}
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

export const formatAccuracy = (value: number) => `${value.toFixed(1)}%`;

function ScopeSelect({ scope, onChange }: { scope: Scope; onChange: (scope: Scope) => void }) {
	return (
		<div className="flex items-center gap-2">
			<span className="text-muted-foreground text-[11px]">Cadence</span>
			<ClearableSelect
				ariaLabel="Filter by cadence"
				placeholder="Cadence"
				value={scope}
				className="w-[136px]"
				options={CLASSES.map((value) => {
					const Icon = TIME_CLASS_ICON[value];
					return {
						value,
						label: timeClassLabel(value),
						icon: (
							<Icon
								className="size-3.5"
								aria-hidden
							/>
						)
					};
				})}
				onChange={(value) => onChange(value as Scope)}
			/>
		</div>
	);
}

interface CompareSheetProps {
	me: string;
	games: Game[];
	defaultScope: Scope;
}

export function CompareSheet({ me, games, defaultScope }: CompareSheetProps) {
	const [open, setOpen] = useState(false);
	const [rival, setRival] = useState("");
	const [scope, setScope] = useState<Scope>(defaultScope);

	return (
		<Sheet
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				// Closing the drawer forgets the comparison: reopening starts clean.
				if (!next) {
					setRival("");
					setScope(defaultScope);
				}
			}}
		>
			<SheetTrigger asChild>
				<Button size="sm">
					<Users
						className="size-3.5"
						aria-hidden
					/>
					Compare
				</Button>
			</SheetTrigger>
			{/* Bottom sheet on a phone, right-hand drawer on a desktop. */}
			<SheetContent
				side="bottom"
				className="sm:inset-y-0 sm:right-0 sm:left-auto sm:h-full sm:w-[38rem] sm:rounded-none sm:border-t-0 sm:border-l"
			>
				<SheetHeader>
					<SheetTitle>Compare with another player</SheetTitle>
					<SheetDescription>
						Your numbers next to theirs, in the same window. Nothing about the other player is
						stored.
					</SheetDescription>
				</SheetHeader>
				<ComparePanel
					me={me}
					games={games}
					scope={scope}
					onScopeChange={setScope}
					rival={rival}
					onCompare={setRival}
				/>
			</SheetContent>
		</Sheet>
	);
}

interface ComparePanelProps {
	me: string;
	games: Game[];
	scope: Scope;
	onScopeChange: (scope: Scope) => void;
	rival: string;
	onCompare: (username: string) => void;
}

/** Everything inside the sheet, kept separate so it can be rendered without a dialog. */
export function ComparePanel({
	me,
	games,
	scope,
	onScopeChange,
	rival,
	onCompare
}: ComparePanelProps) {
	const state = useGamesSync(rival, SYNCED_MONTHS);

	const mineGames = useMemo(
		() => games.filter((game) => scope === NO_FILTER || game.timeClass === scope),
		[games, scope]
	);
	const theirGames = useMemo(
		() => state.games.filter((game) => scope === NO_FILTER || game.timeClass === scope),
		[state.games, scope]
	);

	const settled = rival !== "" && state.status === "ready";

	return (
		<div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
			<CompareForm onCompare={onCompare} />
			<ScopeSelect
				scope={scope}
				onChange={onScopeChange}
			/>

			{rival === "" ? (
				<EmptyState
					icon={Users}
					title="Nobody to compare with yet"
					body="Type a chess.com username above. You will see who is ahead on each metric, and the rating and accuracy trends side by side."
				/>
			) : null}

			{rival !== "" && state.status === "loading" ? (
				<div className="flex flex-col gap-2">
					<Skeleton className="h-5 w-40" />
					<Skeleton className="h-40 w-full" />
					<Skeleton className="h-40 w-full" />
				</div>
			) : null}

			{rival !== "" && state.status === "error" ? (
				<EmptyState
					icon={Users}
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
			) : null}

			{settled && state.games.length === 0 ? (
				<EmptyState
					icon={Users}
					title="No games found"
					body={`${rival} has no finished games in the last twelve months.`}
				/>
			) : null}

			{settled && state.games.length > 0 ? (
				<Comparison
					me={me}
					rival={rival}
					mineGames={mineGames}
					theirGames={theirGames}
				/>
			) : null}
		</div>
	);
}

interface ComparisonProps {
	me: string;
	rival: string;
	mineGames: Game[];
	theirGames: Game[];
}

function Comparison({ me, rival, mineGames, theirGames }: ComparisonProps) {
	const rows = comparisonRows(
		computeKpis(mineGames),
		computeKpis(theirGames),
		mineGames[0]?.myRating ?? null,
		theirGames[0]?.myRating ?? null
	);
	const ratingPoints = pairMonthly(monthlyRating(mineGames), monthlyRating(theirGames));
	const accuracyPoints = pairMonthly(monthlyAccuracy(mineGames), monthlyAccuracy(theirGames));

	return (
		<>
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
							<td
								className={cn(
									"num py-1.5 text-right",
									row.better === "mine" ? "text-foreground font-semibold" : "text-muted-foreground"
								)}
							>
								{row.mine}
							</td>
							<td
								className={cn(
									"num py-1.5 text-right",
									row.better === "theirs"
										? "text-foreground font-semibold"
										: "text-muted-foreground"
								)}
							>
								{row.theirs}
							</td>
						</tr>
					))}
				</tbody>
			</table>

			<div className="flex flex-col gap-1">
				<p className="text-muted-foreground text-[11px]">
					Monthly average rating — {me} against {rival}
				</p>
				<CompareChart
					points={ratingPoints}
					mineLabel={me}
					theirsLabel={rival}
				/>
			</div>

			{accuracyPoints.some((point) => point.mine !== null || point.theirs !== null) ? (
				<div className="flex flex-col gap-1">
					<p className="text-muted-foreground text-[11px]">Monthly average accuracy</p>
					<CompareChart
						points={accuracyPoints}
						mineLabel={me}
						theirsLabel={rival}
						format={formatAccuracy}
					/>
				</div>
			) : null}
		</>
	);
}
