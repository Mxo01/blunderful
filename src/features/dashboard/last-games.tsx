import { ArrowUpRight, ChevronRight, User } from "lucide-react";
import { Link, useParams } from "react-router";
import { ColourMark, ResultMark } from "@/components/app/game-marks";
import { CadenceChip } from "@/components/app/time-class-icon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDayMonth, formatDecimal, formatTime } from "@/lib/format";
import { analysisLink } from "@/lib/lichess";
import type { Game } from "@/lib/chesscom/types";
import { cn } from "@/lib/utils";

const SHORTCUT_COUNT = 5;

/**
 * The five most recent games, whatever the cadence filter says: this is the
 * "what did I just play" shortcut, not a filtered slice. Rows stretch to fill
 * the card so it matches the height of the chart beside it.
 */
export function LastGames({ games, className }: { games: Game[]; className?: string }) {
	const { username = "" } = useParams();
	const recent = games.slice(0, SHORTCUT_COUNT);
	if (recent.length === 0) return null;

	return (
		<Card className={cn("gap-3 pt-4 pb-2", className)}>
			<CardHeader className="flex-row items-center justify-between gap-2">
				<CardTitle>Last {recent.length} games</CardTitle>
				<Link
					to={`/u/${encodeURIComponent(username)}/games`}
					className="focus-ring text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5 rounded text-[11px] transition-colors"
				>
					View more
					<ChevronRight
						className="size-3"
						aria-hidden
					/>
				</Link>
			</CardHeader>
			<CardContent className="flex-1 px-2">
				<ul className="divide-border flex h-full flex-col divide-y">
					{recent.map((game) => (
						<li
							key={game.id}
							className="flex-1"
						>
							<Tooltip>
								<TooltipTrigger asChild>
									<a
										href={analysisLink(game).href}
										target="_blank"
										rel="noreferrer noopener"
										className="focus-ring hover:bg-muted/60 group flex h-full items-center gap-2.5 rounded-md px-2 py-2 transition-colors"
									>
										<ResultMark
											outcome={game.outcome}
											className="w-4 shrink-0 text-center"
										/>
										<span className="min-w-0 flex-1">
											<span className="flex min-w-0 items-center gap-1">
												<User
													className="text-muted-foreground size-3 shrink-0"
													aria-hidden
												/>
												<span className="truncate text-xs leading-tight font-medium">
													{game.opponent}
												</span>
											</span>
											<span className="text-muted-foreground num mt-0.5 block truncate text-[10px] leading-tight">
												{game.opponentRating} ·{" "}
												<CadenceChip
													timeClass={game.timeClass}
													className="align-middle"
												/>{" "}
												<ColourMark color={game.color} />
												{game.myAccuracy === null
													? ""
													: ` · ${formatDecimal(game.myAccuracy, 1)} acc`}
											</span>
										</span>
										<span className="num text-muted-foreground shrink-0 text-right text-[10px] leading-tight">
											<span className="block">{formatDayMonth(game.playedAt)}</span>
											<span className="block opacity-60">{formatTime(game.playedAt)}</span>
										</span>
										<ArrowUpRight
											className="text-muted-foreground size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
											aria-hidden
										/>
									</a>
								</TooltipTrigger>
								<TooltipContent side="left">Analyse on Lichess</TooltipContent>
							</Tooltip>
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}
