import type { PieceKind } from "@/lib/learn/types";
import { cn } from "@/lib/utils";

const PIECE_SLUGS: Readonly<Record<PieceKind, string>> = {
	pawn: "pawn",
	knight: "knight",
	bishop: "bishop",
	rook: "rook",
	queen: "queen",
	king: "king"
};

interface Piece3DArtProps {
	kind: PieceKind;
	className?: string;
}

/** Transparent 3D-rendered white piece; assets live in public/pieces/staunton. */
export function Piece3DArt({ kind, className }: Piece3DArtProps) {
	return (
		<span
			aria-hidden
			className={cn("inline-flex shrink-0 items-center justify-center", className)}
		>
			<img
				src={`/pieces/staunton/${PIECE_SLUGS[kind]}.webp`}
				alt=""
				aria-hidden
				draggable={false}
				decoding="async"
				className="h-full w-auto max-w-full object-contain select-none drop-shadow-[0_14px_18px_rgba(0,0,0,0.28)] dark:drop-shadow-[0_14px_18px_rgba(0,0,0,0.5)]"
			/>
		</span>
	);
}
