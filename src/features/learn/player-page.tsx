import { SearchX } from "lucide-react";
import { Link, useParams } from "react-router";
import { EmptyState } from "@/components/app/empty-state";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { findLesson } from "@/lib/learn/lessons";
import { LessonPlayer } from "./player";

function LessonNotFound({ lessonId }: { lessonId: string }) {
	return (
		<EmptyState
			icon={SearchX}
			title="Lesson not found"
			body={`We could not find a lesson called "${lessonId}".`}
			action={
				<Button
					size="sm"
					asChild
				>
					<Link to="/learn">Back to lessons</Link>
				</Button>
			}
		/>
	);
}

export function LearnPlayerPage() {
	const { lessonId = "" } = useParams();
	const lesson = findLesson(lessonId);

	return (
		<div className="flex min-h-dvh flex-col">
			<TopBar />
			<main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:py-8">
				{lesson ? (
					<LessonPlayer
						key={lesson.id}
						lesson={lesson}
					/>
				) : (
					<LessonNotFound lessonId={lessonId} />
				)}
			</main>
		</div>
	);
}
