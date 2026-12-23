import { defaultPieces } from "react-chessboard";
import { PIECE_GUIDE } from "@/lib/learn/pieces";
import type { PieceKind } from "@/lib/learn/types";
import { cn } from "@/lib/utils";

interface PieceArtProps {
	kind: PieceKind;
	className?: string;
}

/** White piece artwork on a board-coloured tile so it reads in both themes. */
export function PieceArt({ kind, className }: PieceArtProps) {
	const guide = PIECE_GUIDE.find((entry) => entry.kind === kind);
	const Art = guide ? defaultPieces[`w${guide.letter}`] : undefined;
	if (!Art) return null;

	return (
		<span
			aria-hidden
			className={cn(
				"inline-flex size-12 shrink-0 items-center justify-center rounded-lg p-1.5",
				className
			)}
			style={{ backgroundColor: "var(--board-dark)" }}
		>
			<Art />
		</span>
	);
}
