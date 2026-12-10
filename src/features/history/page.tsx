import { Search, SlidersHorizontal, Timer, User, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { ColourMark, ResultMark } from "@/components/app/game-marks";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CadenceChip, TIME_CLASS_ICON } from "@/components/app/time-class-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import type { ReactNode } from "react";
import type { GamesState } from "@/app/use-games";
import { analysisLink } from "@/lib/lichess";
import type { Game, Outcome, TimeClass } from "@/lib/chesscom/types";
import { formatDayMonth, formatDecimal, formatTime, timeClassLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 40;
const CLASSES: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];
const RESULTS: { value: Outcome | "all"; label: string }[] = [
	{ value: "all", label: "All results" },
	{ value: "win", label: "Won" },
	{ value: "loss", label: "Lost" },
	{ value: "draw", label: "Drawn" }
];

export function HistoryPage() {
	const state = useOutletContext<GamesState>();
	const [result, setResult] = useState<Outcome | "all">("all");
	const [color, setColor] = useState<"all" | "white" | "black">("all");
	const [timeClass, setTimeClass] = useState<TimeClass | "all">("all");
	const [opponent, setOpponent] = useState("");
	const [limit, setLimit] = useState(PAGE_SIZE);

	const filtered = useMemo(() => {
		const needle = opponent.trim().toLowerCase();
		return state.games.filter((game) => {
			if (result !== "all" && game.outcome !== result) return false;
			if (color !== "all" && game.color !== color) return false;
			if (timeClass !== "all" && game.timeClass !== timeClass) return false;
			if (needle && !game.opponent.toLowerCase().includes(needle)) return false;
			return true;
		});
	}, [state.games, result, color, timeClass, opponent]);

	const visible = filtered.slice(0, limit);

	if (state.status === "loading") {
		return (
			<div className="flex flex-col gap-2">
				{Array.from({ length: 8 }).map((_, index) => (
					<div
						key={index}
						className="bg-muted/60 h-11 animate-pulse rounded-lg"
					/>
				))}
			</div>
		);
	}

	if (state.status === "error") {
		return (
			<EmptyState
				icon={SlidersHorizontal}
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

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-center gap-2">
				<div className="relative">
					<Search
						className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
						aria-hidden
					/>
					<label
						htmlFor="opponent-filter"
						className="sr-only"
					>
						Filter by opponent
					</label>
					<Input
						id="opponent-filter"
						value={opponent}
						onChange={(event) => {
							setOpponent(event.target.value);
							setLimit(PAGE_SIZE);
						}}
						placeholder="Opponent…"
						className="h-9 w-44 pl-8 text-base sm:h-8 sm:text-xs"
					/>
				</div>

				<ClearableSelect
					ariaLabel="Filter by result"
					placeholder="Result"
					value={result}
					className="w-[136px]"
					options={RESULTS.map((option) => ({
						value: option.value,
						label: option.label,
						icon:
							option.value === "all" ? undefined : (
								<ResultMark
									outcome={option.value}
									silent
								/>
							)
					})).filter((option) => option.value !== "all")}
					onChange={(value) => {
						setResult(value as Outcome | "all");
						setLimit(PAGE_SIZE);
					}}
					onClear={() => {
						setResult("all");
						setLimit(PAGE_SIZE);
					}}
				/>

				<ClearableSelect
					ariaLabel="Filter by colour"
					placeholder="Colour"
					value={color}
					className="w-[136px]"
					options={[
						{
							value: "white",
							label: "White",
							icon: (
								<ColourMark
									color="white"
									silent
								/>
							)
						},
						{
							value: "black",
							label: "Black",
							icon: (
								<ColourMark
									color="black"
									silent
								/>
							)
						}
					]}
					onChange={(value) => {
						setColor(value as "all" | "white" | "black");
						setLimit(PAGE_SIZE);
					}}
					onClear={() => {
						setColor("all");
						setLimit(PAGE_SIZE);
					}}
				/>

				<ClearableSelect
					ariaLabel="Filter by cadence"
					placeholder="Cadence"
					value={timeClass}
					className="w-[136px]"
					options={CLASSES.map((value) => ({
						value,
						label: timeClassLabel(value),
						icon: (() => {
							const Icon = TIME_CLASS_ICON[value];
							return (
								<Icon
									className="size-3.5"
									aria-hidden
								/>
							);
						})()
					}))}
					onChange={(value) => {
						setTimeClass(value as TimeClass | "all");
						setLimit(PAGE_SIZE);
					}}
					onClear={() => {
						setTimeClass("all");
						setLimit(PAGE_SIZE);
					}}
				/>

				<p
					className="text-muted-foreground ml-auto text-[11px]"
					aria-live="polite"
				>
					{filtered.length} of {state.games.length} games
				</p>
			</div>

			{filtered.length === 0 ? (
				<EmptyState
					icon={Search}
					title="No game matches these filters"
					body="Loosen a filter, or clear the opponent search."
				/>
			) : (
				<>
					<div className="border-border hidden overflow-hidden rounded-xl border md:block">
						<table className="w-full border-collapse text-xs">
							<caption className="sr-only">Your games, newest first</caption>
							<thead>
								<tr className="bg-muted/50 text-muted-foreground text-left">
									<Th>Date</Th>
									<Th>Opponent</Th>
									<Th>Colour</Th>
									<Th>Result</Th>
									<Th>Cadence</Th>
									<Th className="text-right">Accuracy</Th>
									<Th className="text-right">Moves</Th>
									<Th className="text-right">Analysis</Th>
								</tr>
							</thead>
							<tbody>
								{visible.map((game) => (
									<tr
										key={game.id}
										className="border-border hover:bg-muted/40 border-t transition-colors"
									>
										<Td className="num text-muted-foreground whitespace-nowrap">
											{formatDayMonth(game.playedAt)}
											<span className="ml-1.5 text-[10px] opacity-60">
												{formatTime(game.playedAt)}
											</span>
										</Td>
										<Td>
											<span className="flex items-center gap-1.5">
												<User
													className="text-muted-foreground size-3 shrink-0"
													aria-hidden
												/>
												<span className="font-medium">{game.opponent}</span>
												<span className="text-muted-foreground num">{game.opponentRating}</span>
											</span>
										</Td>
										<Td>
											<ColourMark color={game.color} />
										</Td>
										<Td className="whitespace-nowrap">
											<span className="flex items-center gap-1">
												<ResultMark outcome={game.outcome} />
												{game.flagged ? (
													<Timer
														className="text-muted-foreground size-3"
														aria-label="lost on time"
													/>
												) : null}
											</span>
										</Td>
										<Td className="text-muted-foreground">
											<CadenceChip timeClass={game.timeClass} />
										</Td>
										<Td className="num text-right">
											{game.myAccuracy === null ? "n/a" : formatDecimal(game.myAccuracy, 1)}
										</Td>
										<Td className="num text-muted-foreground text-right">{game.plyCount}</Td>
										<Td className="text-right">
											<AnalysisLink game={game} />
										</Td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<ul className="flex flex-col gap-2 md:hidden">
						{visible.map((game) => (
							<li
								key={game.id}
								className="border-border bg-card rounded-xl border p-3"
							>
								<div className="flex items-start justify-between gap-2">
									<div className="min-w-0">
										<p className="flex items-center gap-1 truncate text-xs font-medium">
											<User
												className="text-muted-foreground size-3 shrink-0"
												aria-hidden
											/>
											{game.opponent}
											<span className="text-muted-foreground num ml-1.5">
												{game.opponentRating}
											</span>
										</p>
										<p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
											{formatDayMonth(game.playedAt)} {formatTime(game.playedAt)} ·{" "}
											<CadenceChip timeClass={game.timeClass} /> <ColourMark color={game.color} />
											{game.myAccuracy === null
												? ""
												: ` · ${formatDecimal(game.myAccuracy, 1)} accuracy`}
										</p>
									</div>
									<span className="flex items-center gap-1">
										<ResultMark outcome={game.outcome} />
										{game.flagged ? (
											<Timer
												className="text-muted-foreground size-3"
												aria-label="lost on time"
											/>
										) : null}
									</span>
								</div>
								<div className="mt-2 flex items-center justify-end gap-2">
									<AnalysisLink game={game} />
								</div>
							</li>
						))}
					</ul>

					{filtered.length > visible.length ? (
						<Button
							variant="outline"
							size="sm"
							className="mx-auto"
							onClick={() => setLimit((current) => current + PAGE_SIZE)}
						>
							Show {Math.min(PAGE_SIZE, filtered.length - visible.length)} more
						</Button>
					) : null}
				</>
			)}
		</div>
	);
}

interface ClearableOption {
	value: string;
	label: string;
	icon?: ReactNode;
}

interface ClearableSelectProps {
	ariaLabel: string;
	placeholder: string;
	value: string;
	options: ClearableOption[];
	className?: string;
	onChange: (value: string) => void;
	onClear: () => void;
}

/** A filter with no "All" entry: empty means everything, and X clears it. */
function ClearableSelect({
	ariaLabel,
	placeholder,
	value,
	options,
	className,
	onChange,
	onClear
}: ClearableSelectProps) {
	const selected = options.find((option) => option.value === value);

	return (
		<div className="flex items-center">
			<Select
				value={value}
				onValueChange={onChange}
			>
				<SelectTrigger
					size="sm"
					className={cn(selected && "rounded-r-none", className)}
					aria-label={ariaLabel}
				>
					<span className={cn("truncate", !selected && "text-muted-foreground")}>
						{selected ? selected.label : placeholder}
					</span>
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem
							key={option.value}
							value={option.value}
						>
							<span className="flex items-center gap-2">
								{option.icon}
								{option.label}
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{selected ? (
				<button
					type="button"
					onClick={onClear}
					aria-label={`Clear ${ariaLabel.replace("Filter by ", "")} filter`}
					className="focus-ring border-input text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-7 shrink-0 items-center justify-center rounded-r-md border border-l-0 transition-colors"
				>
					<X className="size-3.5" />
				</button>
			) : null}
		</div>
	);
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
	return (
		<th
			scope="col"
			className={cn("px-3 py-2 text-[11px] font-medium", className)}
		>
			{children}
		</th>
	);
}

function Td({ children, className }: { children: React.ReactNode; className?: string }) {
	return <td className={cn("px-3 py-2 align-middle", className)}>{children}</td>;
}

function AnalysisLink({ game }: { game: Game }) {
	const link = analysisLink(game);

	return (
		<div className="flex items-center justify-end gap-1">
			<Tooltip>
				<TooltipTrigger asChild>
					<a
						href={link.href}
						target="_blank"
						rel="noreferrer noopener"
						className="focus-ring border-border hover:bg-muted inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
					>
						<img
							src="/brand/lichess.png"
							alt=""
							width={14}
							height={14}
							className="size-3.5 rounded-[3px]"
						/>
						Analyse
					</a>
				</TooltipTrigger>
				<TooltipContent>
					{link.direct
						? "Analyse on Lichess"
						: "Cannot be replayed from a move list: opens chess.com"}
				</TooltipContent>
			</Tooltip>
			<Tooltip>
				<TooltipTrigger asChild>
					<a
						href={game.url}
						target="_blank"
						rel="noreferrer noopener"
						aria-label={`Open the game against ${game.opponent} on chess.com`}
						className="focus-ring border-border hover:bg-muted inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors"
					>
						<img
							src="/brand/chesscom.png"
							alt=""
							width={14}
							height={14}
							className="size-3.5 rounded-[3px]"
						/>
						chess.com
					</a>
				</TooltipTrigger>
				<TooltipContent>Open on chess.com</TooltipContent>
			</Tooltip>
		</div>
	);
}
