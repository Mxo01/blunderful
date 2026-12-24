/** A single accepted SAN, or alternative accepted SANs at a line's final learner move. */
export type LessonMove = string | readonly string[];

export const PIECES = ["king", "queen", "rook", "bishop", "knight", "pawn"] as const;

export type PieceKind = (typeof PIECES)[number];

export type LessonTrack = "basics" | "strategies";

export interface Lesson {
	id: string;
	title: string;
	summary: string;
	piece?: PieceKind;
	/** Section of the learn list; lessons without one belong to basics. */
	track?: LessonTrack;
	steps: readonly LessonStep[];
}

export interface LessonStep {
	fen: string;
	prompt: string;
	line: readonly LessonMove[];
	hints?: readonly string[];
	wrong?: Readonly<Record<string, string>>;
	success: string;
	movesFrom?: string;
}

export interface LessonIssue {
	lessonId: string;
	stepIndex: number | null;
	message: string;
}
