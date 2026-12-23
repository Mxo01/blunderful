import { describe, expect, it, vi } from "vite-plus/test";
import { isLessonCompleted, markLessonCompleted, readCompletedLessons } from "./progress";

const STORAGE_KEY = "blunderful:v1:learn";
const LESSON_ID = "capturing";
const OTHER_LESSON_ID = "castling";
const INVALID_JSON = "{not json";
const MOCK_FAILURE = "storage denied";

interface StoredProgress {
	completed: string[];
}

const seedProgress = (payload: string) => {
	localStorage.setItem(STORAGE_KEY, payload);
};

const readStoredProgress = (): unknown => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");

const READ_CASES: readonly {
	name: string;
	payload: string | null;
	expected: readonly string[];
}[] = [
	{ name: "nothing stored", payload: null, expected: [] },
	{ name: "an empty string", payload: "", expected: [] },
	{ name: "corrupt json", payload: INVALID_JSON, expected: [] },
	{ name: "a null json document", payload: "null", expected: [] },
	{ name: "a non-object json document", payload: `"${LESSON_ID}"`, expected: [] },
	{ name: "an object without completed", payload: `{"other":["${LESSON_ID}"]}`, expected: [] },
	{ name: "a non-array completed field", payload: `{"completed":"${LESSON_ID}"}`, expected: [] },
	{
		name: "a completed list with a non-string entry",
		payload: `{"completed":["${LESSON_ID}",7]}`,
		expected: []
	},
	{ name: "an empty completed list", payload: '{"completed":[]}', expected: [] },
	{
		name: "a valid completed list",
		payload: `{"completed":["${LESSON_ID}","${OTHER_LESSON_ID}"]}`,
		expected: [LESSON_ID, OTHER_LESSON_ID]
	}
];

describe("readCompletedLessons", () => {
	it.each(READ_CASES)("returns the stored lessons for $name", ({ payload, expected }) => {
		// GIVEN
		if (payload !== null) seedProgress(payload);
		const testSubject = readCompletedLessons;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toEqual(expected);
	});

	it("returns an empty list when storage refuses to be read", () => {
		// GIVEN
		const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error(MOCK_FAILURE);
		});
		const testSubject = readCompletedLessons;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toEqual([]);
		getItem.mockRestore();
	});
});

describe("markLessonCompleted", () => {
	it("stores the lesson under the learn key", () => {
		// GIVEN
		const testSubject = markLessonCompleted;

		// WHEN
		testSubject(LESSON_ID);

		// THEN
		expect(localStorage.getItem(STORAGE_KEY)).toBe(
			JSON.stringify({ completed: [LESSON_ID] } satisfies StoredProgress)
		);
	});

	it("appends to the lessons already completed", () => {
		// GIVEN
		seedProgress(JSON.stringify({ completed: [OTHER_LESSON_ID] } satisfies StoredProgress));
		const testSubject = markLessonCompleted;

		// WHEN
		testSubject(LESSON_ID);

		// THEN
		expect(readStoredProgress()).toEqual({ completed: [OTHER_LESSON_ID, LESSON_ID] });
	});

	it("does not rewrite storage for a lesson already completed", () => {
		// GIVEN
		seedProgress(JSON.stringify({ completed: [LESSON_ID] } satisfies StoredProgress));
		const setItem = vi.spyOn(localStorage, "setItem");
		const testSubject = markLessonCompleted;

		// WHEN
		testSubject(LESSON_ID);

		// THEN
		expect(setItem).not.toHaveBeenCalled();
		expect(readStoredProgress()).toEqual({ completed: [LESSON_ID] });
		setItem.mockRestore();
	});

	it("replaces corrupt stored progress", () => {
		// GIVEN
		seedProgress(INVALID_JSON);
		const testSubject = markLessonCompleted;

		// WHEN
		testSubject(LESSON_ID);

		// THEN
		expect(readStoredProgress()).toEqual({ completed: [LESSON_ID] });
	});

	it("stays silent when storage refuses to be written", () => {
		// GIVEN
		const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error(MOCK_FAILURE);
		});
		const testSubject = markLessonCompleted;

		// WHEN
		const act = () => testSubject(LESSON_ID);

		// THEN
		expect(act).not.toThrow();
		expect(setItem).toHaveBeenCalled();
		setItem.mockRestore();
		expect(localStorage.length).toBe(0);
	});
});

describe("isLessonCompleted", () => {
	it("is true when the lesson is stored as completed", () => {
		// GIVEN
		seedProgress(JSON.stringify({ completed: [LESSON_ID] } satisfies StoredProgress));
		const testSubject = isLessonCompleted;

		// WHEN
		const result = testSubject(LESSON_ID);

		// THEN
		expect(result).toBe(true);
	});

	it.each([
		{ name: "another lesson is stored", payload: `{"completed":["${OTHER_LESSON_ID}"]}` },
		{ name: "nothing is stored", payload: null },
		{ name: "stored progress is corrupt", payload: INVALID_JSON }
	])("is false when $name", ({ payload }) => {
		// GIVEN
		if (payload !== null) seedProgress(payload);
		const testSubject = isLessonCompleted;

		// WHEN
		const result = testSubject(LESSON_ID);

		// THEN
		expect(result).toBe(false);
	});
});
