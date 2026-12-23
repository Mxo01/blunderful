const STORAGE_KEY = "blunderful:v1:learn";

interface LearnProgress {
	completed: string[];
}

function isStringArray(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readCompleted(): string[] {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== "object" || parsed === null || !("completed" in parsed)) return [];
		const { completed } = parsed as { completed: unknown };
		return isStringArray(completed) ? completed : [];
	} catch {
		return [];
	}
}

export function readCompletedLessons(): string[] {
	return readCompleted();
}

export function markLessonCompleted(id: string): void {
	const completed = readCompleted();
	if (completed.includes(id)) return;
	const next: LearnProgress = { completed: [...completed, id] };
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
	} catch {
		// Storage full or disabled: the lesson still finishes, progress just is not saved.
	}
}

export function isLessonCompleted(id: string): boolean {
	return readCompleted().includes(id);
}
