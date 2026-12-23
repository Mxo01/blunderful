import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vite-plus/test";
import { findLesson } from "@/lib/learn/lessons";
import { renderWithProviders } from "@/test/render";
import { LearnPlayerPage } from "./player-page";

vi.mock("./player", () => ({
	LessonPlayer: ({ lesson }: { lesson: { id: string; title: string } }) => (
		<p>
			Playing {lesson.id}: {lesson.title}
		</p>
	)
}));

const KNOWN_LESSON_ID = "piece-pawn";
const KNOWN_LESSON_TITLE = "The pawn";
const UNKNOWN_LESSON_ID = "no-such-lesson";
const NOT_FOUND_TITLE = "Lesson not found";
const BACK_LINK_NAME = "Back to lessons";
const LESSONS_PATH = "/learn";

function renderPlayerRoute(route: string) {
	return renderWithProviders(
		<Routes>
			<Route
				path="/learn/:lessonId"
				element={<LearnPlayerPage />}
			/>
		</Routes>,
		{ route }
	);
}

describe("LearnPlayerPage", () => {
	it("renders the lesson player for a known lesson", () => {
		// GIVEN a lesson id that exists in the catalogue
		expect(findLesson(KNOWN_LESSON_ID)).toBeDefined();

		// WHEN the player route renders for that id
		const testSubject = renderPlayerRoute(`${LESSONS_PATH}/${KNOWN_LESSON_ID}`);

		// THEN the player mounts with that lesson and no error state appears
		expect(
			testSubject.getByText(`Playing ${KNOWN_LESSON_ID}: ${KNOWN_LESSON_TITLE}`)
		).toBeInTheDocument();
		expect(testSubject.queryByText(NOT_FOUND_TITLE)).toBeNull();
	});

	it("shows the not-found state with a link back to the lessons list for an unknown id", () => {
		// GIVEN an id that is not in the catalogue
		expect(findLesson(UNKNOWN_LESSON_ID)).toBeUndefined();

		// WHEN the player route renders for that id
		const testSubject = renderPlayerRoute(`${LESSONS_PATH}/${UNKNOWN_LESSON_ID}`);

		// THEN the empty state names the missing id and links back to the list
		expect(testSubject.getByText(NOT_FOUND_TITLE)).toBeInTheDocument();
		expect(
			testSubject.getByText(`We could not find a lesson called "${UNKNOWN_LESSON_ID}".`)
		).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BACK_LINK_NAME })).toHaveAttribute(
			"href",
			LESSONS_PATH
		);
	});

	it("treats a missing lesson param as an unknown lesson", () => {
		// GIVEN the page rendered outside a route that supplies a lesson id
		// WHEN it renders
		const testSubject = renderWithProviders(<LearnPlayerPage />);

		// THEN the empty state shows an empty id and links back to the list
		expect(testSubject.getByText(NOT_FOUND_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText('We could not find a lesson called "".')).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BACK_LINK_NAME })).toHaveAttribute(
			"href",
			LESSONS_PATH
		);
	});
});
