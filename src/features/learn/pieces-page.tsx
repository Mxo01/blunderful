import { ArrowLeft, ChevronLeft, ChevronRight, Crown } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { lessonsForPiece } from "@/lib/learn/lessons";
import { PIECE_GUIDE } from "@/lib/learn/pieces";
import { cn } from "@/lib/utils";
import { STAGGER } from "./motion";
import { Piece3DArt } from "./piece-3d-art";

function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" &&
		typeof window.matchMedia === "function" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

function scrollBehavior(): ScrollBehavior {
	return prefersReducedMotion() ? "auto" : "smooth";
}

export function PiecesPage() {
	const trackRef = useRef<HTMLUListElement>(null);
	const scrollFrameRef = useRef<number | null>(null);
	const [activeIndex, setActiveIndex] = useState(0);

	const updateActiveIndex = useCallback(() => {
		const track = trackRef.current;
		if (!track) return;
		const trackLeft = track.getBoundingClientRect().left;
		let closestIndex = 0;
		let closestDistance = Number.POSITIVE_INFINITY;
		for (let index = 0; index < track.children.length; index += 1) {
			const slide = track.children[index];
			if (!(slide instanceof HTMLElement)) continue;
			const distance = Math.abs(slide.getBoundingClientRect().left - trackLeft);
			if (distance < closestDistance) {
				closestDistance = distance;
				closestIndex = index;
			}
		}
		setActiveIndex(closestIndex);
	}, []);

	const scheduleActiveUpdate = useCallback(() => {
		if (scrollFrameRef.current !== null) return;
		scrollFrameRef.current = requestAnimationFrame(() => {
			scrollFrameRef.current = null;
			updateActiveIndex();
		});
	}, [updateActiveIndex]);

	useEffect(() => {
		const frame = requestAnimationFrame(() => updateActiveIndex());
		window.addEventListener("resize", scheduleActiveUpdate);
		return () => {
			cancelAnimationFrame(frame);
			if (scrollFrameRef.current !== null) {
				cancelAnimationFrame(scrollFrameRef.current);
				scrollFrameRef.current = null;
			}
			window.removeEventListener("resize", scheduleActiveUpdate);
		};
	}, [scheduleActiveUpdate, updateActiveIndex]);

	function goToPiece(direction: -1 | 1) {
		const track = trackRef.current;
		if (!track) return;
		const targetIndex = Math.min(Math.max(activeIndex + direction, 0), PIECE_GUIDE.length - 1);
		if (targetIndex === activeIndex) return;
		const targetSlide = track.children[targetIndex];
		if (!(targetSlide instanceof HTMLElement)) return;
		const delta = targetSlide.getBoundingClientRect().left - track.getBoundingClientRect().left;
		track.scrollBy({ left: delta, behavior: scrollBehavior() });
	}

	const canGoPrev = activeIndex > 0;
	const canGoNext = activeIndex < PIECE_GUIDE.length - 1;

	return (
		<div className="flex h-dvh flex-col overflow-hidden md:h-auto md:min-h-dvh md:overflow-visible [&>header]:shrink-0">
			<TopBar />
			<main className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-4 pt-2 md:block md:flex-none md:px-4 md:py-8">
				<div className="flex shrink-0 flex-col gap-1 sm:gap-2">
					<Reveal>
						<Link
							to="/learn"
							className="focus-ring text-muted-foreground hover:text-foreground inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md text-sm font-medium transition-colors sm:min-h-0 sm:text-xs"
						>
							<ArrowLeft
								className="size-4 sm:size-3.5"
								aria-hidden
							/>
							Back to lessons
						</Link>
					</Reveal>
					<Reveal delay={STAGGER[1]}>
						<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Meet the pieces</h1>
					</Reveal>
					<Reveal
						className="hidden md:block"
						delay={STAGGER[2]}
					>
						<p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
							What each piece is worth and how it plays. Pick one to practise it on the board.
						</p>
					</Reveal>
				</div>

				{PIECE_GUIDE.length === 0 ? (
					<div className="mt-6 sm:mt-8">
						<EmptyState
							icon={Crown}
							title="No pieces yet"
							body="The piece guide will show up here."
						/>
					</div>
				) : (
					<Reveal
						className="mt-2 flex min-h-0 min-w-0 flex-1 flex-col md:mt-8 md:block"
						delay={STAGGER[2]}
					>
						<div className="relative flex min-h-0 flex-1 flex-col md:block">
							<ul
								ref={trackRef}
								onScroll={scheduleActiveUpdate}
								className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain md:flex-none"
							>
								{PIECE_GUIDE.map((guide, index) => {
									const firstLesson = lessonsForPiece(guide.kind)[0];
									const to = firstLesson ? `/learn/${firstLesson.id}` : "/learn";
									const isActive = index === activeIndex;
									return (
										<li
											key={guide.kind}
											className="h-full w-full shrink-0 snap-start"
										>
											<div
												className={cn(
													"flex h-full min-h-0 flex-col gap-2 p-2 transition-opacity duration-300 sm:p-4 md:block md:h-auto md:p-8 md:px-16",
													isActive ? "opacity-100" : "opacity-70"
												)}
											>
												<div className="flex h-full min-h-0 flex-col gap-2 sm:gap-6 md:grid md:h-auto md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-center">
													<div className="flex shrink-0 items-center justify-center">
														<Piece3DArt
															kind={guide.kind}
															className="h-52 sm:h-60 lg:h-64"
														/>
													</div>
													<div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 md:flex-none md:items-start">
														<div className="order-1 flex shrink-0 flex-wrap items-center gap-2">
															<h2 className="text-2xl leading-none font-semibold tracking-tight sm:text-3xl">
																{guide.name}
															</h2>
															<Badge className="shrink-0">{guide.valueLabel}</Badge>
														</div>
														<Button
															asChild
															className="order-2 h-12 w-full shrink-0 text-sm md:order-3 md:h-9 md:w-auto"
														>
															<Link to={to}>Start the {guide.name.toLowerCase()} lesson</Link>
														</Button>
														<div className="no-scrollbar order-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain pr-1 pb-2 sm:gap-3 md:order-2 md:flex-none md:gap-4 md:overflow-visible md:pr-0 md:pb-0">
															<p className="text-muted-foreground text-sm leading-relaxed">
																{guide.summary}
															</p>
															<div className="flex flex-col gap-2.5 sm:gap-3">
																<div>
																	<h3 className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase">
																		How it moves
																	</h3>
																	<p className="mt-1 text-sm leading-relaxed">{guide.moves}</p>
																</div>
																<div>
																	<h3 className="text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase">
																		How it captures
																	</h3>
																	<p className="mt-1 text-sm leading-relaxed">{guide.captures}</p>
																</div>
															</div>
														</div>
													</div>
												</div>
											</div>
										</li>
									);
								})}
							</ul>
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Previous piece"
								onClick={() => goToPiece(-1)}
								disabled={!canGoPrev}
								className="absolute top-1/2 left-3 hidden -translate-y-1/2 md:inline-flex"
							>
								<ChevronLeft
									className="size-4"
									aria-hidden
								/>
							</Button>
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Next piece"
								onClick={() => goToPiece(1)}
								disabled={!canGoNext}
								className="absolute top-1/2 right-3 hidden -translate-y-1/2 md:inline-flex"
							>
								<ChevronRight
									className="size-4"
									aria-hidden
								/>
							</Button>
						</div>
						<div className="flex shrink-0 items-center justify-center gap-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3 md:mt-3 md:pt-0 md:pb-0">
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Previous piece"
								onClick={() => goToPiece(-1)}
								disabled={!canGoPrev}
								className="size-11 md:hidden"
							>
								<ChevronLeft
									className="size-5"
									aria-hidden
								/>
							</Button>
							<div
								aria-hidden
								className="flex items-center gap-1.5"
							>
								{PIECE_GUIDE.map((guide, index) => (
									<span
										key={guide.kind}
										className={cn(
											"h-1.5 rounded-full transition-[width] duration-300",
											index === activeIndex ? "bg-primary w-5" : "bg-muted-foreground/30 w-1.5"
										)}
									/>
								))}
							</div>
							<Button
								variant="outline"
								size="icon-sm"
								aria-label="Next piece"
								onClick={() => goToPiece(1)}
								disabled={!canGoNext}
								className="size-11 md:hidden"
							>
								<ChevronRight
									className="size-5"
									aria-hidden
								/>
							</Button>
						</div>
					</Reveal>
				)}
			</main>
		</div>
	);
}
