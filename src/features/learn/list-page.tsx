import { BookOpen, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LESSONS } from "@/lib/learn/lessons";
import type { Lesson } from "@/lib/learn/types";
import { cn } from "@/lib/utils";
import { DailyPuzzleSection } from "./daily-puzzle";
import { LessonPreview } from "./lesson-preview";
import { CARD_HOVER_SHADOW_CLASS, STAGGER } from "./motion";

const CARD_HEIGHT_CLASS = "h-[300px] sm:h-[420px]";
const CARD_NARROW_WIDTH_CLASS = "w-[220px] sm:w-[300px]";
const CARD_EMPHASIZED_WIDTH_CLASS = "w-[300px] sm:w-[420px]";
const BASE_NARROW_WIDTH_PX = 220;
const BASE_EMPHASIZED_WIDTH_PX = 300;
const SM_NARROW_WIDTH_PX = 300;
const SM_EMPHASIZED_WIDTH_PX = 420;
const SM_BREAKPOINT_PX = 640;
const CAROUSEL_GAP_PX = 16;
const TRACK_PADDING_PX = 8;
const SCROLL_EDGE_PX = 1;
const SCROLL_TARGET_TOLERANCE_PX = 4;
const WIDTH_TRANSITION_MS = 500;
const PROGRAMMATIC_SETTLE_FALLBACK_MS = WIDTH_TRANSITION_MS + 300;
const MANUAL_SETTLE_DEBOUNCE_MS = 140;

function stepCountLabel(count: number): string {
	return count === 1 ? "1 step" : `${count} steps`;
}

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

function isSmallScreen(): boolean {
	if (typeof window === "undefined") return false;
	if (typeof window.matchMedia === "function") {
		return window.matchMedia(`(min-width: ${SM_BREAKPOINT_PX}px)`).matches;
	}
	return window.innerWidth >= SM_BREAKPOINT_PX;
}

function carouselWidths(track: HTMLUListElement): { narrow: number; wide: number } {
	const constants = isSmallScreen()
		? { narrow: SM_NARROW_WIDTH_PX, wide: SM_EMPHASIZED_WIDTH_PX }
		: { narrow: BASE_NARROW_WIDTH_PX, wide: BASE_EMPHASIZED_WIDTH_PX };
	// Emphasized cards are square, so the fixed card height is the fallback width.
	const firstCard = track.firstElementChild;
	if (firstCard instanceof HTMLElement) {
		const measuredHeight = firstCard.getBoundingClientRect().height;
		if (measuredHeight > 0) {
			return { narrow: constants.narrow, wide: measuredHeight };
		}
	}
	return constants;
}

/** Scroll position that aligns the target card in the final one-wide layout. */
function finalScrollLeft(track: HTMLUListElement, targetIndex: number): number {
	const cardCount = track.children.length;
	if (cardCount === 0) return 0;
	const { narrow, wide } = carouselWidths(track);
	const finalTotalWidth =
		TRACK_PADDING_PX * 2 + cardCount * narrow + (wide - narrow) + (cardCount - 1) * CAROUSEL_GAP_PX;
	const maxScroll = Math.max(0, finalTotalWidth - track.clientWidth);
	const targetLeft = targetIndex * (narrow + CAROUSEL_GAP_PX);
	return Math.min(Math.max(targetLeft, 0), maxScroll);
}

function LessonCard({
	lesson,
	isEmphasized,
	onHoverChange,
	onFocusChange
}: {
	lesson: Lesson;
	isEmphasized: boolean;
	onHoverChange: (hovering: boolean) => void;
	onFocusChange: (focused: boolean) => void;
}) {
	return (
		<li
			className={cn(
				"min-w-0 shrink-0 transition-[width] duration-500 ease-out",
				CARD_HEIGHT_CLASS,
				isEmphasized ? CARD_EMPHASIZED_WIDTH_CLASS : CARD_NARROW_WIDTH_CLASS
			)}
		>
			<Link
				to={`/learn/${lesson.id}`}
				onPointerEnter={(event) => {
					if (event.pointerType !== "touch") onHoverChange(true);
				}}
				onPointerLeave={(event) => {
					if (event.pointerType !== "touch") onHoverChange(false);
				}}
				onFocus={() => onFocusChange(true)}
				onBlur={() => onFocusChange(false)}
				className="focus-ring group block h-full w-full rounded-[2rem]"
			>
				<Card
					className={cn(
						"group-hover:border-primary/50 relative h-full w-full gap-0 overflow-hidden rounded-[inherit] py-0 transition-[border-color,box-shadow] duration-300 ease-out",
						CARD_HOVER_SHADOW_CLASS
					)}
				>
					<div className="absolute inset-0 flex items-center justify-center overflow-hidden">
						<LessonPreview lesson={lesson} />
					</div>
					<div className="from-background via-background/95 pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-1.5 bg-linear-to-b to-transparent p-3 pb-14 sm:p-4 sm:pb-16">
						<div className="flex items-start justify-between gap-2">
							<h3 className="min-w-0 text-sm font-semibold tracking-tight">{lesson.title}</h3>
							<span className="text-muted-foreground num shrink-0 text-xs sm:text-[11px]">
								{stepCountLabel(lesson.steps.length)}
							</span>
						</div>
						<p
							className={cn(
								"text-muted-foreground text-sm leading-relaxed sm:text-xs",
								isEmphasized ? "line-clamp-3 sm:line-clamp-none" : "hidden sm:block"
							)}
						>
							{lesson.summary}
						</p>
					</div>
				</Card>
			</Link>
		</li>
	);
}

export function LearnListPage() {
	const lessons = LESSONS.filter((lesson) => lesson.piece === undefined);
	const trackRef = useRef<HTMLUListElement>(null);
	const programmaticFrameRef = useRef<number | null>(null);
	const isProgrammaticRef = useRef(false);
	const programmaticTargetRef = useRef(0);
	const programmaticLeftRef = useRef<number | null>(null);
	const programmaticStartRef = useRef(0);
	const settleTimerRef = useRef<number | null>(null);
	const settleGenerationRef = useRef(0);
	const activeIndexRef = useRef(0);
	const touchingRef = useRef(false);
	const manualSettleTimerRef = useRef<number | null>(null);
	const [activeIndex, setActiveIndex] = useState(0);
	const [hoverIndex, setHoverIndex] = useState<number | null>(null);
	const [focusIndex, setFocusIndex] = useState<number | null>(null);
	const [programmaticRequest, setProgrammaticRequest] = useState<{
		targetIndex: number;
		generation: number;
	} | null>(null);
	const [canScrollPrev, setCanScrollPrev] = useState(false);
	const [canScrollNext, setCanScrollNext] = useState(false);
	const emphasizedIndex = hoverIndex ?? focusIndex ?? activeIndex;

	const updateScrollState = useCallback((preserveIndex: number) => {
		const track = trackRef.current;
		if (!track) return;
		const maxScroll = track.scrollWidth - track.clientWidth;
		setCanScrollPrev(track.scrollLeft > SCROLL_EDGE_PX);
		setCanScrollNext(track.scrollLeft < maxScroll - SCROLL_EDGE_PX);
		activeIndexRef.current = preserveIndex;
		setActiveIndex(preserveIndex);
	}, []);

	const finalizeProgrammatic = useCallback(
		(generation: number) => {
			if (generation !== settleGenerationRef.current) return;
			if (settleTimerRef.current !== null) {
				window.clearTimeout(settleTimerRef.current);
				settleTimerRef.current = null;
			}
			isProgrammaticRef.current = false;
			updateScrollState(programmaticTargetRef.current);
		},
		[updateScrollState]
	);

	const beginProgrammaticMove = useCallback(
		(track: HTMLUListElement, targetIndex: number) => {
			const cardCount = track.children.length;
			setHoverIndex(null);
			setFocusIndex(null);
			setActiveIndex(targetIndex);
			activeIndexRef.current = targetIndex;
			setCanScrollPrev(targetIndex > 0);
			setCanScrollNext(targetIndex < cardCount - 1);

			isProgrammaticRef.current = true;
			programmaticTargetRef.current = targetIndex;
			programmaticLeftRef.current = null;
			programmaticStartRef.current = performance.now();
			const generation = settleGenerationRef.current + 1;
			settleGenerationRef.current = generation;
			if (programmaticFrameRef.current !== null) {
				cancelAnimationFrame(programmaticFrameRef.current);
				programmaticFrameRef.current = null;
			}
			if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
			if (manualSettleTimerRef.current !== null) {
				window.clearTimeout(manualSettleTimerRef.current);
				manualSettleTimerRef.current = null;
			}
			settleTimerRef.current = window.setTimeout(
				() => finalizeProgrammatic(generation),
				PROGRAMMATIC_SETTLE_FALLBACK_MS
			);
			setProgrammaticRequest({ targetIndex, generation });
		},
		[finalizeProgrammatic]
	);

	const clearManualSettle = useCallback(() => {
		if (manualSettleTimerRef.current !== null) {
			window.clearTimeout(manualSettleTimerRef.current);
			manualSettleTimerRef.current = null;
		}
	}, []);

	const settleManualScroll = useCallback(() => {
		const track = trackRef.current;
		if (!track) return;
		const cardCount = track.children.length;
		if (cardCount === 0) return;

		let targetIndex = 0;
		let closestDistance = Number.POSITIVE_INFINITY;
		for (let index = 0; index < cardCount; index += 1) {
			const distance = Math.abs(track.scrollLeft - finalScrollLeft(track, index));
			if (distance < closestDistance) {
				closestDistance = distance;
				targetIndex = index;
			}
		}

		if (targetIndex === activeIndexRef.current && closestDistance <= SCROLL_TARGET_TOLERANCE_PX) {
			clearManualSettle();
			updateScrollState(targetIndex);
			return;
		}
		beginProgrammaticMove(track, targetIndex);
	}, [beginProgrammaticMove, clearManualSettle, updateScrollState]);

	const scheduleManualSettle = useCallback(() => {
		if (isProgrammaticRef.current) return;
		clearManualSettle();
		manualSettleTimerRef.current = window.setTimeout(() => {
			manualSettleTimerRef.current = null;
			settleManualScroll();
		}, MANUAL_SETTLE_DEBOUNCE_MS);
	}, [clearManualSettle, settleManualScroll]);

	const handleScrollEnd = useCallback(() => {
		if (!isProgrammaticRef.current) {
			if (!touchingRef.current) settleManualScroll();
			return;
		}
		const track = trackRef.current;
		const expectedLeft = programmaticLeftRef.current;
		if (!track || expectedLeft === null) return;
		if (Math.abs(track.scrollLeft - expectedLeft) > SCROLL_TARGET_TOLERANCE_PX) {
			return;
		}
		const generation = settleGenerationRef.current;
		const elapsed = performance.now() - programmaticStartRef.current;
		const minSettleMs = prefersReducedMotion() ? 0 : WIDTH_TRANSITION_MS;
		const remaining = minSettleMs - elapsed;
		if (remaining > 0) {
			if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
			settleTimerRef.current = window.setTimeout(() => finalizeProgrammatic(generation), remaining);
			return;
		}
		finalizeProgrammatic(generation);
	}, [finalizeProgrammatic, settleManualScroll]);

	const handleResize = useCallback(() => {
		const track = trackRef.current;
		if (!track) return;
		track.scrollLeft = finalScrollLeft(track, activeIndexRef.current);
		updateScrollState(activeIndexRef.current);
	}, [updateScrollState]);

	useEffect(() => {
		const frame = requestAnimationFrame(() => {
			const track = trackRef.current;
			if (!track) return;
			track.scrollLeft = 0;
			updateScrollState(0);
		});
		window.addEventListener("resize", handleResize);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", handleResize);
			if (manualSettleTimerRef.current !== null) {
				window.clearTimeout(manualSettleTimerRef.current);
				manualSettleTimerRef.current = null;
			}
			if (settleTimerRef.current !== null) {
				window.clearTimeout(settleTimerRef.current);
				settleTimerRef.current = null;
			}
			if (programmaticFrameRef.current !== null) {
				cancelAnimationFrame(programmaticFrameRef.current);
				programmaticFrameRef.current = null;
			}
			settleGenerationRef.current += 1;
			isProgrammaticRef.current = false;
			touchingRef.current = false;
		};
	}, [handleResize, updateScrollState, lessons.length]);

	// The move starts one frame after the commit that applies the target
	// emphasis, so the final layout is known when the offset is computed.
	useEffect(() => {
		if (programmaticRequest === null) return;
		const track = trackRef.current;
		if (!track) return;
		const { targetIndex, generation } = programmaticRequest;
		const frame = requestAnimationFrame(() => {
			if (programmaticFrameRef.current === frame) programmaticFrameRef.current = null;
			if (generation !== settleGenerationRef.current) return;
			const left = finalScrollLeft(track, targetIndex);
			programmaticLeftRef.current = left;
			track.scrollTo({ left, behavior: scrollBehavior() });
		});
		programmaticFrameRef.current = frame;
		return () => {
			cancelAnimationFrame(frame);
			programmaticFrameRef.current = null;
		};
	}, [programmaticRequest]);

	useEffect(() => {
		const track = trackRef.current;
		if (!track) return;
		track.addEventListener("scrollend", handleScrollEnd);
		return () => track.removeEventListener("scrollend", handleScrollEnd);
	}, [handleScrollEnd, lessons.length]);

	function scrollToCard(direction: -1 | 1) {
		const track = trackRef.current;
		if (!track) return;
		const cardCount = track.children.length;
		if (cardCount === 0) return;

		const baseIndex = isProgrammaticRef.current
			? programmaticTargetRef.current
			: activeIndexRef.current;
		const targetIndex = Math.min(Math.max(baseIndex + direction, 0), cardCount - 1);
		if (targetIndex === baseIndex) return;
		beginProgrammaticMove(track, targetIndex);
	}

	function handleTrackScroll() {
		if (isProgrammaticRef.current || touchingRef.current) return;
		scheduleManualSettle();
	}

	function handleTouchStart() {
		touchingRef.current = true;
		clearManualSettle();
	}

	function handleTouchEnd() {
		touchingRef.current = false;
		scheduleManualSettle();
	}

	return (
		<div className="flex min-h-dvh flex-col">
			<TopBar />
			<main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">
				<div className="flex flex-col gap-2">
					<div className="flex flex-wrap items-start justify-between gap-3">
						<Reveal>
							<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
								Learn the basics
							</h1>
						</Reveal>
						<Reveal
							className="w-full shrink-0 sm:w-auto"
							delay={STAGGER[2]}
						>
							<div className="flex flex-col gap-2 sm:flex-row sm:items-center">
								<Button
									size="sm"
									asChild
									className="h-11 w-full text-sm sm:h-8 sm:w-auto sm:text-xs"
								>
									<Link to="/learn/pieces">Meet the pieces</Link>
								</Button>
								<Button
									variant="outline"
									size="sm"
									asChild
									className="h-11 w-full text-sm sm:h-8 sm:w-auto sm:text-xs"
								>
									<Link to="/learn/openings">Openings</Link>
								</Button>
							</div>
						</Reveal>
					</div>
					<Reveal delay={STAGGER[1]}>
						<p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
							Short interactive lessons. Move the pieces on the board to answer each step; your
							progress stays in this browser.
						</p>
					</Reveal>
				</div>

				<DailyPuzzleSection />

				{lessons.length === 0 ? (
					<div className="mt-8">
						<EmptyState
							icon={BookOpen}
							title="No lessons yet"
							body="New lessons will show up here."
						/>
					</div>
				) : (
					<section
						id="basics"
						className="mt-6 flex min-w-0 scroll-mt-4 flex-col gap-4 sm:mt-8"
					>
						<div className="flex items-center justify-between gap-3">
							<h2 className="text-lg font-semibold tracking-tight">More basics</h2>
							<div className="flex items-center gap-3 sm:gap-1.5">
								<Button
									variant="outline"
									size="icon-sm"
									aria-label="Previous lessons"
									onClick={() => scrollToCard(-1)}
									disabled={!canScrollPrev}
									className="size-11 sm:size-8"
								>
									<ChevronLeft
										className="size-5 sm:size-4"
										aria-hidden
									/>
								</Button>
								<Button
									variant="outline"
									size="icon-sm"
									aria-label="Next lessons"
									onClick={() => scrollToCard(1)}
									disabled={!canScrollNext}
									className="size-11 sm:size-8"
								>
									<ChevronRight
										className="size-5 sm:size-4"
										aria-hidden
									/>
								</Button>
							</div>
						</div>
						<Reveal
							className="min-w-0"
							delay={STAGGER[1]}
						>
							<ul
								ref={trackRef}
								onScroll={handleTrackScroll}
								onTouchStart={handleTouchStart}
								onTouchEnd={handleTouchEnd}
								onTouchCancel={handleTouchEnd}
								className="no-scrollbar -mx-2 flex gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain px-2 pt-3 pb-5"
							>
								{lessons.map((lesson, index) => (
									<LessonCard
										key={lesson.id}
										lesson={lesson}
										isEmphasized={index === emphasizedIndex}
										onHoverChange={(hovering) => {
											if (isProgrammaticRef.current) return;
											setHoverIndex((current) =>
												hovering ? index : current === index ? null : current
											);
										}}
										onFocusChange={(focused) => {
											if (isProgrammaticRef.current) return;
											setFocusIndex((current) =>
												focused ? index : current === index ? null : current
											);
										}}
									/>
								))}
							</ul>
						</Reveal>
					</section>
				)}
			</main>
		</div>
	);
}
