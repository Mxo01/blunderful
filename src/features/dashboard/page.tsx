import {
	type LucideIcon,
	Clock,
	Crosshair,
	Crown,
	Flame,
	Gauge,
	Lightbulb,
	Swords,
	Timer,
	TrendingUp,
	Trophy
} from "lucide-react";
import { useMemo, useState } from "react";
import { useOutletContext, useParams, useSearchParams } from "react-router";
import { ChartCard } from "@/components/app/chart-card";
import { TIME_CLASS_ICON } from "@/components/app/time-class-icon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CompareBar, CompareSection } from "./compare";
import { LastGames } from "./last-games";
import { EmptyState } from "@/components/app/empty-state";
import { KpiCard } from "@/components/app/kpi-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { GamesState } from "@/app/use-games";
import {
	accuracySeries,
	classBreakdown,
	computeKpis,
	focusTimeClass,
	hourBuckets,
	openingsBreakdown,
	ratingSeries,
	timePressureBuckets,
	weekdayBuckets
} from "@/lib/chesscom/stats";
import type { Game, TimeClass } from "@/lib/chesscom/types";
import { formatDecimal, formatPercent, timeClassLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AccuracyChart, OpeningChart, PerformanceChart, RatingChart } from "./charts";

const CLASSES: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];
type ClassFilter = TimeClass | "all";

export function OverviewPage() {
	const state = useOutletContext<GamesState>();
	const [filter, setFilter] = useState<ClassFilter>("all");
	const [params, setParams] = useSearchParams();
	const { username = "" } = useParams();
	const rival = params.get("compare");

	const games = state.games;
	const filtered = useMemo(
		() => (filter === "all" ? games : games.filter((game) => game.timeClass === filter)),
		[games, filter]
	);

	const view = useMemo(() => buildView(filtered, filter), [filtered, filter]);
	const counts = useMemo<Record<ClassFilter, number>>(() => {
		const byClass = { all: games.length } as Record<ClassFilter, number>;
		for (const timeClass of CLASSES) {
			byClass[timeClass] = games.filter((game) => game.timeClass === timeClass).length;
		}
		return byClass;
	}, [games]);

	if (state.status === "loading") return <OverviewSkeleton />;

	if (state.status === "error") {
		return (
			<EmptyState
				icon={Gauge}
				title="Could not read those games"
				body={state.error ?? undefined}
				action={
					<Button
						size="sm"
						onClick={() => state.refresh(true)}
					>
						Try again
					</Button>
				}
			/>
		);
	}

	if (games.length === 0) {
		return (
			<EmptyState
				icon={Swords}
				title="No finished games found"
				body="This account has no rated or casual games in the last twelve months, or the username is not the one you play with."
			/>
		);
	}

	const ratingNow = view.rating.at(-1)?.rating ?? null;
	const classLabel = timeClassLabel(view.focusClass);
	const FocusIcon = TIME_CLASS_ICON[view.focusClass];
	const tiltScore = view.kpis.tiltScoreRate;
	const baseline = view.kpis.baselineScoreRate;
	const tiltBody =
		view.kpis.tiltGames < 5 || tiltScore === null
			? `Only ${view.kpis.tiltGames} games came right after a loss, which is too few to say anything. A game counts here when it starts within 30 minutes of the previous one.`
			: tiltScore >= baseline
				? `No tilt: after a loss you score ${formatPercent(tiltScore)}, better than your ${formatPercent(baseline)} overall. The next game is not the problem.`
				: `After a loss you score ${formatPercent(tiltScore)}, down from ${formatPercent(baseline)} overall: you give back ${formatPercent(baseline - tiltScore)} on the game right after a defeat.`;

	const ranked = [...view.classes].sort((a, b) => b.score - a.score);
	const best = ranked[0];
	const worst = ranked[ranked.length - 1];
	const cadenceBody =
		best === undefined
			? "No games."
			: worst === undefined || worst.timeClass === best.timeClass
				? `Every game is ${timeClassLabel(best.timeClass)}: ${formatPercent(best.score)} score over ${best.games}.`
				: `${timeClassLabel(best.timeClass)} is your best cadence at ${formatPercent(best.score)}, ${timeClassLabel(worst.timeClass)} your worst at ${formatPercent(worst.score)}.`;

	const insights = [
		{ icon: Flame, title: "Tilt", body: tiltBody },
		{ icon: Lightbulb, title: "Weakest opening", body: view.weakOpening },
		{ icon: Gauge, title: "By cadence", body: cadenceBody }
	];

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex flex-wrap items-center gap-1.5">
					<FilterPill
						active={filter === "all"}
						onClick={() => setFilter("all")}
						label="All"
						count={counts.all}
					/>
					{CLASSES.filter((timeClass) => counts[timeClass] > 0).map((timeClass) => (
						<FilterPill
							key={timeClass}
							active={filter === timeClass}
							onClick={() => setFilter(timeClass)}
							label={timeClassLabel(timeClass)}
							count={counts[timeClass]}
							Icon={TIME_CLASS_ICON[timeClass]}
						/>
					))}
				</div>
				<CompareBar onCompare={(username) => setParams({ compare: username })} />
			</div>

			<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
				<KpiCard
					label="Games"
					value={view.kpis.games}
					hint={`${view.kpis.activeDays} days played`}
					icon={Swords}
				/>
				<KpiCard
					label="Win rate"
					value={formatPercent(view.kpis.winRate)}
					hint={`${view.kpis.wins}W · ${view.kpis.losses}L · ${view.kpis.draws}D`}
					icon={Trophy}
				/>
				<KpiCard
					label="Lost on time"
					value={view.kpis.flaggedLosses}
					hint={`of ${view.kpis.losses} losses`}
					icon={Timer}
				/>
				<KpiCard
					label="Rating"
					value={ratingNow ?? "n/a"}
					hint={`Peak ${view.kpis.peakRating} in ${classLabel}`}
					icon={TrendingUp}
				/>
				<KpiCard
					label="Time per move"
					value={
						view.kpis.avgSecondsPerMove === null
							? "n/a"
							: `${formatDecimal(view.kpis.avgSecondsPerMove, 1)}s`
					}
					hint="from the clock in your games"
					icon={Clock}
				/>
				<KpiCard
					label="Accuracy"
					value={view.kpis.avgAccuracy === null ? "n/a" : formatDecimal(view.kpis.avgAccuracy, 1)}
					hint={
						view.kpis.accuracyGames === 0
							? "chess.com shared none"
							: `over ${view.kpis.accuracyGames} games`
					}
					icon={Crosshair}
				/>
				<KpiCard
					label="Best win"
					value={view.kpis.bestWin ? view.kpis.bestWin.rating : "n/a"}
					hint={view.kpis.bestWin ? `vs ${view.kpis.bestWin.opponent}` : "no wins yet"}
					icon={Crown}
				/>
				<KpiCard
					label="Streak"
					value={streakLabel(view.kpis.currentStreak)}
					hint={`Best run: ${view.kpis.longestWinStreak} wins`}
					icon={Flame}
				/>
			</div>

			{rival ? (
				<CompareSection
					rival={rival}
					me={username}
					myGames={filtered}
					filter={filter}
					onClear={() => setParams({})}
				/>
			) : null}

			<div className="grid gap-3 [&>*]:min-w-0 lg:grid-cols-3">
				<ChartCard
					className="h-full lg:col-span-2"
					bodyClassName="flex-1"
					title={
						<span className="flex items-center gap-1.5">
							Rating over time
							<FocusIcon
								className="text-muted-foreground size-3.5"
								aria-hidden
							/>
						</span>
					}
					description="One cadence at a time: a bullet rating and a daily rating do not belong on the same axis. Dotted line is the ten-game average."
				>
					<RatingChart
						data={view.rating}
						fill
					/>
				</ChartCard>

				<LastGames
					games={games}
					className="h-full"
				/>
			</div>

			<div className="grid gap-3 [&>*]:min-w-0 md:grid-cols-2">
				{view.accuracy.length > 0 ? (
					<ChartCard
						title="Accuracy"
						description={`chess.com reports its own accuracy on ${view.kpis.accuracyGames} of these games.`}
					>
						<AccuracyChart points={view.accuracy} />
					</ChartCard>
				) : null}
				<InsightsCard items={insights} />

				<ChartCard
					className="md:col-span-2"
					title="Score by opening"
					description="Grouped by opening family. Hover a bar for the game count."
				>
					<OpeningChart rows={view.openings} />
				</ChartCard>

				<ChartCard
					title="Thinking time"
					description="Seconds per move, from the clock chess.com writes into every game. Bars are games, the line is your score."
				>
					<PerformanceChart buckets={view.pressure} />
				</ChartCard>

				<ChartCard
					title="Day of the week"
					description="Bars are games played, the line is what you scored. Which days you show up, and which ones pay."
				>
					<PerformanceChart buckets={view.weekdays} />
				</ChartCard>

				<ChartCard
					className="md:col-span-2"
					title="Time of day"
					description="Same reading, by the hour you finished. When you play most, and when it goes well."
				>
					<PerformanceChart
						buckets={view.hours}
						hideEvery={1}
					/>
				</ChartCard>
			</div>
		</div>
	);
}

function buildView(games: Game[], filter: ClassFilter) {
	// The empty state returns before this view is rendered, and every non-empty
	// list has a most-played cadence, so this is never null here.
	const focusClass: TimeClass = filter === "all" ? focusTimeClass(games)! : filter;
	const kpis = computeKpis(games);
	const openings = openingsBreakdown(games);
	const weak = openings
		.filter((row) => row.games >= 3 && row.name !== "Other")
		.sort((a, b) => a.score - b.score)[0];

	return {
		kpis,
		focusClass,
		rating: ratingSeries(games, focusClass ?? undefined),
		openings,
		weekdays: weekdayBuckets(games),
		hours: hourBuckets(games),
		pressure: timePressureBuckets(games),
		accuracy: accuracySeries(games),
		classes: classBreakdown(games),
		weakOpening: weak
			? `Your worst family is the ${weak.name}: ${formatPercent(weak.score)} score across ${weak.games} games. Every other opening does better.`
			: "No opening has at least three games yet, so there is nothing to blame."
	};
}

function streakLabel(streak: { kind: string; count: number } | null) {
	if (!streak) return "n/a";
	const [one, many] =
		streak.kind === "win"
			? ["win", "wins"]
			: streak.kind === "loss"
				? ["loss", "losses"]
				: ["draw", "draws"];
	return `${streak.count} ${streak.count === 1 ? one : many}`;
}

interface FilterPillProps {
	active: boolean;
	onClick: () => void;
	label: string;
	count: number;
	Icon?: LucideIcon;
}

function FilterPill({ active, onClick, label, count, Icon }: FilterPillProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-pressed={active}
			className={cn(
				"focus-ring flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors",
				active
					? "border-primary bg-primary text-primary-foreground"
					: "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
			)}
		>
			{Icon ? (
				<Icon
					className="size-3.5"
					aria-hidden
				/>
			) : null}
			{label}
			<span
				className={cn("num text-[10px]", active ? "opacity-70" : "opacity-50")}
				title={`${count} games`}
			>
				{count}
			</span>
		</button>
	);
}

interface Insight {
	icon: typeof Flame;
	title: string;
	body: string;
}

/** One card, three rows: the same shape as the last-games panel beside it. */
function InsightsCard({ items }: { items: Insight[] }) {
	return (
		<Card className="h-full gap-3 pt-4 pb-2">
			<CardHeader>
				<CardTitle>What the numbers say</CardTitle>
				<CardDescription>Score is a win plus half a draw, so a draw is not a loss.</CardDescription>
			</CardHeader>
			<CardContent className="flex-1 px-2">
				<ul className="divide-border flex h-full flex-col divide-y">
					{items.map((item) => (
						<li
							key={item.title}
							className="flex flex-1 items-center gap-3 px-2 py-2"
						>
							<span className="bg-primary/10 flex size-8 shrink-0 items-center justify-center rounded-lg">
								<item.icon
									className="size-4 opacity-70"
									aria-hidden
								/>
							</span>
							<div className="min-w-0">
								<p className="text-[11px] font-medium">{item.title}</p>
								<p className="text-muted-foreground mt-0.5 text-[11px] leading-relaxed">
									{item.body}
								</p>
							</div>
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}

function OverviewSkeleton() {
	return (
		<div className="flex flex-col gap-4">
			<div className="flex gap-1.5">
				{Array.from({ length: 4 }).map((_, index) => (
					<Skeleton
						key={index}
						className="h-6 w-20 rounded-full"
					/>
				))}
			</div>
			<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
				{Array.from({ length: 8 }).map((_, index) => (
					<Skeleton
						key={index}
						className="h-24 rounded-xl"
					/>
				))}
			</div>
			<div className="grid gap-3 lg:grid-cols-2">
				<Skeleton className="h-64 rounded-xl lg:col-span-2" />
				<Skeleton className="h-56 rounded-xl" />
				<Skeleton className="h-56 rounded-xl" />
			</div>
		</div>
	);
}
