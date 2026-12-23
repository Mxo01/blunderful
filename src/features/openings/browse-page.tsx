import { ArrowLeft, LoaderCircle, Search, SearchX } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { firstMoveFen } from "@/lib/openings/context";
import {
	ECO_VOLUMES,
	ECO_VOLUME_LABELS,
	ecoVolume,
	filterOpenings,
	parsePgnMoves
} from "@/lib/openings/dataset";
import type { EcoVolume, Opening } from "@/lib/openings/types";
import { cn } from "@/lib/utils";
import { MiniBoard } from "./mini-board";
import { CARD_REVEAL_BATCH, CARD_REVEAL_STAGGER_MS, STAGGER } from "./motion";
import { OpeningsError, OpeningsLoading } from "./states";
import { useOpenings } from "./use-openings";

const PAGE_SIZE = 36;
const LOAD_MARGIN = "400px 0px";
const EMPTY_OPENINGS: readonly Opening[] = [];
const CARD_HOVER_SHADOW_CLASS =
	"group-hover:shadow-[0_10px_28px_-12px_rgb(0_0_0/0.16)] dark:group-hover:shadow-[0_10px_28px_-12px_rgb(0_0_0/0.09)]";

type VolumeFilter = EcoVolume | "all";

interface OpeningEntry {
	opening: Opening;
	delay: number;
}

interface OpeningGroup {
	family: string;
	entries: OpeningEntry[];
	total: number;
}

const CHIP_CLASS =
	"focus-ring inline-flex min-h-11 shrink-0 items-center rounded-md border px-3 text-sm font-medium transition-colors sm:min-h-8 sm:px-2.5 sm:text-xs";

function chipClass(active: boolean): string {
	return cn(
		CHIP_CLASS,
		active
			? "border-primary bg-primary text-primary-foreground"
			: "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
	);
}

/** Without IntersectionObserver there is no scroll trigger, so show everything at once. */
function firstPageSize(): number {
	return typeof IntersectionObserver === "undefined" ? Number.MAX_SAFE_INTEGER : PAGE_SIZE;
}

function moveCountLabel(count: number): string {
	return count === 1 ? "1 move" : `${count} moves`;
}

/** Family name is everything before the first colon (for example "Sicilian Defense"). */
function openingFamily(name: string): string {
	const colon = name.indexOf(":");
	return (colon === -1 ? name : name.slice(0, colon)).trim();
}

function groupOpenings(results: readonly Opening[], limit: number): OpeningGroup[] {
	const totals = new Map<string, number>();
	for (const opening of results) {
		const family = openingFamily(opening.name);
		totals.set(family, (totals.get(family) ?? 0) + 1);
	}
	const grouped = new Map<string, OpeningEntry[]>();
	for (const [index, opening] of results.slice(0, limit).entries()) {
		const family = openingFamily(opening.name);
		const entry: OpeningEntry = {
			opening,
			delay: (index % CARD_REVEAL_BATCH) * CARD_REVEAL_STAGGER_MS
		};
		const entries = grouped.get(family);
		if (entries) entries.push(entry);
		else grouped.set(family, [entry]);
	}
	return Array.from(grouped, ([family, entries]) => ({
		family,
		entries,
		total: totals.get(family)!
	}));
}

const OpeningCard = memo(function OpeningCard({
	opening,
	delay
}: {
	opening: Opening;
	delay: number;
}) {
	const moves = useMemo(() => parsePgnMoves(opening.pgn), [opening.pgn]);
	const previewFen = useMemo(() => firstMoveFen(opening), [opening]);
	const volume = ecoVolume(opening.eco);

	return (
		<li className="min-w-0">
			<Reveal delay={delay}>
				<Link
					to={`/learn/openings/${opening.id}`}
					className="focus-ring group relative block aspect-square overflow-hidden rounded-[2rem]"
				>
					<Card
						className={cn(
							"group-hover:border-primary/50 relative h-full w-full gap-0 overflow-hidden rounded-[inherit] py-0 transition-[border-color,box-shadow] duration-300 ease-out",
							CARD_HOVER_SHADOW_CLASS
						)}
					>
						<div className="absolute inset-0 flex items-center justify-center overflow-hidden">
							<MiniBoard
								fen={previewFen}
								className="h-full w-auto shrink-0 transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.06] motion-safe:group-focus-visible:scale-[1.06]"
							/>
						</div>
						<div className="from-background via-background/95 pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-2 bg-linear-to-t to-transparent p-4 pt-16 sm:p-5 sm:pt-20">
							<div className="flex items-center justify-between gap-2">
								<div className="flex min-w-0 items-center gap-1.5">
									<Badge
										variant="outline"
										className="num text-[11px]"
									>
										{opening.eco}
									</Badge>
									{volume ? (
										<span className="text-muted-foreground bg-muted/70 truncate rounded-full px-2 py-0.5 text-xs sm:text-[11px]">
											{ECO_VOLUME_LABELS[volume]}
										</span>
									) : null}
								</div>
								<span className="text-muted-foreground num shrink-0 text-[11px]">
									{moveCountLabel(moves.length)}
								</span>
							</div>
							<h4 className="line-clamp-2 text-[15px] leading-snug font-semibold tracking-tight sm:text-base">
								{opening.name}
							</h4>
							<p className="text-muted-foreground num line-clamp-1 text-[11px]">
								{moves.join(" ")}
							</p>
						</div>
					</Card>
				</Link>
			</Reveal>
		</li>
	);
});

export function OpeningsBrowsePage() {
	const { state, retry } = useOpenings();
	const [query, setQuery] = useState("");
	const [volume, setVolume] = useState<VolumeFilter>("all");
	const [visibleCount, setVisibleCount] = useState(firstPageSize);
	const sentinelRef = useRef<HTMLDivElement | null>(null);

	const openings = state.status === "ready" ? state.openings : EMPTY_OPENINGS;
	const results = useMemo(() => filterOpenings(openings, query, volume), [openings, query, volume]);
	const groups = useMemo(() => groupOpenings(results, visibleCount), [results, visibleCount]);
	const hasMore = visibleCount < results.length;
	const resultSummary = `${results.length} ${results.length === 1 ? "opening" : "openings"}`;

	useEffect(() => {
		if (!hasMore) return;
		const sentinel = sentinelRef.current!;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setVisibleCount((count) => Math.min(count + PAGE_SIZE, results.length));
				}
			},
			{ rootMargin: LOAD_MARGIN }
		);
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [hasMore, results.length, visibleCount]);

	return (
		<div className="flex min-h-dvh flex-col">
			<TopBar />
			<main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
				<div className="flex flex-col gap-4 sm:gap-6">
					<Reveal>
						<Link
							to="/learn"
							className="focus-ring text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm font-medium transition-colors sm:min-h-0 sm:text-xs"
						>
							<ArrowLeft
								className="size-4 sm:size-3.5"
								aria-hidden
							/>
							Back to Learn
						</Link>
					</Reveal>

					<div className="flex flex-col gap-2">
						<Reveal>
							<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Openings</h1>
						</Reveal>
						<Reveal delay={STAGGER[1]}>
							<p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
								Theory from the lichess chess-openings collection. Search by name or ECO, filter by
								volume, then open a line or drill the moves.
							</p>
						</Reveal>
					</div>

					{state.status === "loading" ? <OpeningsLoading /> : null}
					{state.status === "error" ? (
						<OpeningsError
							message={state.message}
							onRetry={retry}
						/>
					) : null}

					{state.status === "ready" ? (
						<div className="flex flex-col gap-4">
							<div className="relative">
								<Search
									className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
									aria-hidden
								/>
								<Input
									type="search"
									value={query}
									onChange={(event) => {
										setQuery(event.target.value);
										setVisibleCount(firstPageSize());
									}}
									placeholder="Search by name or ECO"
									aria-label="Search openings"
									className="h-11 pl-9 text-[15px] sm:h-9 sm:text-sm"
								/>
							</div>

							<fieldset className="m-0 flex min-w-0 flex-wrap gap-1.5 border-0 p-0">
								<legend className="sr-only">ECO volume</legend>
								<button
									type="button"
									aria-pressed={volume === "all"}
									onClick={() => {
										setVolume("all");
										setVisibleCount(firstPageSize());
									}}
									className={chipClass(volume === "all")}
								>
									All
								</button>
								{ECO_VOLUMES.map((entry) => (
									<button
										key={entry}
										type="button"
										aria-pressed={volume === entry}
										onClick={() => {
											setVolume(entry);
											setVisibleCount(firstPageSize());
										}}
										className={chipClass(volume === entry)}
									>
										{ECO_VOLUME_LABELS[entry]}
									</button>
								))}
							</fieldset>

							<p
								aria-live="polite"
								className="text-muted-foreground num text-sm sm:text-xs"
							>
								{resultSummary}
							</p>

							{results.length === 0 ? (
								<EmptyState
									icon={SearchX}
									title="No openings found"
									body="Try another name or ECO code, or clear the filters."
									action={
										<Button
											variant="outline"
											className="h-11 text-sm sm:h-9"
											onClick={() => {
												setQuery("");
												setVolume("all");
												setVisibleCount(firstPageSize());
											}}
										>
											Clear filters
										</Button>
									}
								/>
							) : (
								<div className="flex flex-col gap-6 sm:gap-8">
									{groups.map((group) => (
										<section
											key={group.family}
											className="flex min-w-0 flex-col gap-3"
										>
											<div className="border-border/70 flex items-baseline justify-between gap-3 border-b pb-2">
												<h3 className="min-w-0 text-base font-semibold tracking-tight sm:text-lg">
													{group.family}
												</h3>
												<span className="text-muted-foreground num border-border shrink-0 rounded-full border px-2.5 py-0.5 text-xs sm:text-[11px]">
													{group.total} {group.total === 1 ? "line" : "lines"}
												</span>
											</div>
											<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
												{group.entries.map((entry) => (
													<OpeningCard
														key={entry.opening.id}
														opening={entry.opening}
														delay={entry.delay}
													/>
												))}
											</ul>
										</section>
									))}

									{hasMore ? (
										<div
											ref={sentinelRef}
											className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm sm:text-xs"
										>
											<LoaderCircle
												className="size-4 animate-spin"
												aria-hidden
											/>
											Loading more openings...
										</div>
									) : (
										<p className="text-muted-foreground num py-6 text-center text-sm sm:text-xs">
											End of results
										</p>
									)}
								</div>
							)}
						</div>
					) : null}
				</div>
			</main>
		</div>
	);
}
