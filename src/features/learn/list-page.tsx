import { BookOpen } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { LESSONS } from "@/lib/learn/lessons";
import { DailyPuzzleSection } from "./daily-puzzle";
import { LessonCarousel } from "./lesson-carousel";
import { STAGGER } from "./motion";

export function LearnListPage() {
	const basicsLessons = LESSONS.filter(
		(lesson) => lesson.piece === undefined && lesson.track !== "strategies"
	);
	const strategyLessons = LESSONS.filter((lesson) => lesson.track === "strategies");
	const hasLessons = basicsLessons.length > 0 || strategyLessons.length > 0;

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

				{!hasLessons ? (
					<div className="mt-8">
						<EmptyState
							icon={BookOpen}
							title="No lessons yet"
							body="New lessons will show up here."
						/>
					</div>
				) : (
					<div className="mt-6 flex flex-col gap-8 sm:mt-8 sm:gap-10">
						{basicsLessons.length > 0 ? (
							<div
								id="basics"
								className="scroll-mt-4"
							>
								<LessonCarousel
									title="Basics"
									lessons={basicsLessons}
								/>
							</div>
						) : null}
						{strategyLessons.length > 0 ? (
							<LessonCarousel
								title="Strategies"
								lessons={strategyLessons}
							/>
						) : null}
					</div>
				)}
			</main>
		</div>
	);
}
