import {
	ArrowLeft,
	ArrowLeftRight,
	ChevronLeft,
	ChevronRight,
	RotateCcw,
	SearchX
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { buildOpeningSteps } from "@/lib/openings/context";
import {
	ECO_VOLUME_LABELS,
	ecoVolume,
	findOpening,
	indexOpeningsByEpd,
	lineTranspositions,
	transpositions
} from "@/lib/openings/dataset";
import type { EcoVolume, Opening } from "@/lib/openings/types";
import { cn } from "@/lib/utils";
import { OpeningBoard } from "./board";
import { OpeningsError, OpeningsLoading } from "./states";
import { useOpenings } from "./use-openings";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const SIDE_LABELS = { white: "White", black: "Black" } as const;

const ECO_VOLUME_BLURBS: Readonly<Record<EcoVolume, string>> = {
	A: "Flank and irregular openings that begin with 1.b4, 1.Nf3, 1.g3 or another sidestep.",
	B: "Semi-open games after 1.e4 where Black avoids 1...e5 and the Sicilian.",
	C: "Open games that start with 1.e4 e5 or the Sicilian Defence.",
	D: "Closed games that start with 1.d4 d5.",
	E: "Indian defences that start with 1.d4 Nf6 and related set-ups."
};

const BACK_LINK_CLASS =
	"focus-ring text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm font-medium transition-colors sm:min-h-0 sm:text-xs";

const STEP_BUTTON_CLASS =
	"focus-ring num inline-flex min-h-11 items-center rounded-md border px-2.5 text-sm transition-colors sm:min-h-8 sm:px-2 sm:text-xs";

function OpeningLine({ opening, openings }: { opening: Opening; openings: readonly Opening[] }) {
	const steps = useMemo(() => buildOpeningSteps(opening), [opening]);
	const related = useMemo(() => transpositions(openings, opening), [openings, opening]);
	const epdIndex = useMemo(() => indexOpeningsByEpd(openings), [openings]);
	const stepMatches = useMemo(
		() => lineTranspositions(steps, epdIndex, opening.id),
		[steps, epdIndex, opening.id]
	);
	const volume = ecoVolume(opening.eco);
	const [ply, setPly] = useState(0);

	const lastStep = ply > 0 ? steps[ply - 1] : undefined;
	const boardFen = lastStep ? lastStep.fenAfter : START_FEN;
	const currentStepIndex = ply - 1;
	const currentMatches = stepMatches[currentStepIndex] ?? [];

	return (
		<div className="flex flex-col gap-4 sm:gap-6">
			<div className="flex flex-col gap-1.5">
				<div className="flex flex-wrap items-center gap-2">
					<Badge
						variant="outline"
						className="num text-sm sm:text-xs"
					>
						{opening.eco}
					</Badge>
					{volume ? (
						<span className="text-muted-foreground text-sm sm:text-xs">
							{ECO_VOLUME_LABELS[volume]}
						</span>
					) : null}
				</div>
				<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{opening.name}</h1>
				{volume ? (
					<p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
						{ECO_VOLUME_BLURBS[volume]}
					</p>
				) : null}
			</div>

			<div className="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
				<div className="flex flex-col gap-3">
					<OpeningBoard
						position={boardFen}
						orientation="white"
						arrows={[]}
						interactive={false}
						className="mx-auto w-full max-w-[380px] shadow-lg sm:mx-0"
					/>

					<div className="flex items-center justify-center gap-2">
						<Button
							variant="outline"
							size="icon-sm"
							aria-label="Back to start"
							disabled={ply === 0}
							onClick={() => setPly(0)}
							className="size-11 sm:size-9"
						>
							<RotateCcw
								className="size-5 sm:size-4"
								aria-hidden
							/>
						</Button>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label="Previous move"
							disabled={ply === 0}
							onClick={() => setPly(ply - 1)}
							className="size-11 sm:size-9"
						>
							<ChevronLeft
								className="size-5 sm:size-4"
								aria-hidden
							/>
						</Button>
						<span
							aria-live="polite"
							className="text-muted-foreground num min-w-28 text-center text-sm sm:min-w-24 sm:text-xs"
						>
							{ply === 0 ? "Start" : `Move ${ply} of ${steps.length}`}
						</span>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label="Next move"
							disabled={ply >= steps.length}
							onClick={() => setPly(ply + 1)}
							className="size-11 sm:size-9"
						>
							<ChevronRight
								className="size-5 sm:size-4"
								aria-hidden
							/>
						</Button>
					</div>

					<ol
						aria-label="Main line"
						className="flex flex-wrap gap-1.5"
					>
						{steps.map((step, index) => {
							const active = index === currentStepIndex;
							const matches = stepMatches[index] ?? [];
							return (
								<li key={step.index}>
									<button
										type="button"
										onClick={() => setPly(index + 1)}
										aria-current={active ? "step" : undefined}
										title={
											matches.length > 0
												? `Transposes to ${matches.map((match) => match.name).join(", ")}`
												: undefined
										}
										className={cn(
											STEP_BUTTON_CLASS,
											"gap-1",
											active
												? "border-primary bg-primary text-primary-foreground"
												: "border-border bg-card hover:bg-muted"
										)}
									>
										{step.side === "white" ? `${step.moveNumber}. ` : ""}
										{step.san}
										{matches.length > 0 ? (
											<>
												<ArrowLeftRight
													className="size-3.5 shrink-0"
													aria-hidden
												/>
												<span className="sr-only">
													{` transposes to ${matches.map((match) => match.name).join(", ")}`}
												</span>
											</>
										) : null}
									</button>
								</li>
							);
						})}
					</ol>
				</div>

				<div className="flex flex-col gap-4">
					<Card className="gap-2 py-3 sm:py-4">
						<CardHeader className="px-3 sm:px-4">
							<p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase sm:text-[11px]">
								{lastStep
									? `Move ${lastStep.moveNumber}: ${SIDE_LABELS[lastStep.side]}`
									: "Start position"}
							</p>
						</CardHeader>
						<CardContent className="px-3 sm:px-4">
							<p className="text-[15px] leading-relaxed sm:text-sm">
								{lastStep
									? lastStep.text
									: "Every line begins from the standard starting position. White moves first."}
							</p>
						</CardContent>
					</Card>

					{currentMatches.length > 0 ? (
						<div className="flex flex-col gap-2">
							<h2 className="text-sm font-semibold tracking-tight">Transposes to</h2>
							<p className="text-muted-foreground text-sm sm:text-xs">
								This move reaches the final position of another opening.
							</p>
							<div className="flex flex-wrap gap-2">
								{currentMatches.map((candidate) => (
									<Button
										key={candidate.id}
										variant="outline"
										asChild
										className="h-11 text-sm sm:h-8 sm:text-xs"
									>
										<Link to={`/learn/openings/${candidate.id}`}>{candidate.name}</Link>
									</Button>
								))}
							</div>
						</div>
					) : null}

					{related.length > 0 ? (
						<div className="flex flex-col gap-2">
							<h2 className="text-sm font-semibold tracking-tight">Transpositions</h2>
							<div className="flex flex-wrap gap-2">
								{related.map((candidate) => (
									<Button
										key={candidate.id}
										variant="outline"
										asChild
										className="h-11 text-sm sm:h-8 sm:text-xs"
									>
										<Link to={`/learn/openings/${candidate.id}`}>{candidate.name}</Link>
									</Button>
								))}
							</div>
						</div>
					) : null}

					<Button
						asChild
						className="h-12 w-full text-base sm:h-9 sm:w-fit sm:text-sm"
					>
						<Link to={`/learn/openings/drill?opening=${encodeURIComponent(opening.id)}`}>
							Drill this opening
						</Link>
					</Button>
				</div>
			</div>
		</div>
	);
}

export function OpeningDetailPage() {
	const { openingId = "" } = useParams();
	const { state, retry } = useOpenings();
	const opening = state.status === "ready" ? findOpening(state.openings, openingId) : undefined;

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
						opening ? (
							<OpeningLine
								key={opening.id}
								opening={opening}
								openings={state.openings}
							/>
						) : (
							<EmptyState
								icon={SearchX}
								title="Opening not found"
								body={`We could not find an opening called "${openingId}".`}
								action={
									<Button
										asChild
										className="h-11 text-sm sm:h-9"
									>
										<Link to="/learn/openings">Back to openings</Link>
									</Button>
								}
							/>
						)
					) : null}
				</div>
			</main>
		</div>
	);
}
