import type { Color, Outcome } from "@/lib/chesscom/types";
import { cn } from "@/lib/utils";

const score = { win: "1", draw: "½", loss: "0" } as const;
const tone = {
	win: "text-success",
	draw: "text-muted-foreground",
	loss: "text-danger"
} as const;
const word = { win: "win", draw: "draw", loss: "loss" } as const;

/** Chess score, 1 / ½ / 0, so a result needs no badge. */
export function ResultMark({
	outcome,
	className,
	silent = false
}: {
	outcome: Outcome;
	className?: string;
	silent?: boolean;
}) {
	return (
		<>
			<span
				aria-hidden
				className={cn("num text-sm font-semibold", tone[outcome], className)}
			>
				{score[outcome]}
			</span>
			{silent ? null : <span className="sr-only">{word[outcome]}</span>}
		</>
	);
}

/** A board square: filled for black, outlined for white. */
export function ColourMark({ color, silent = false }: { color: Color; silent?: boolean }) {
	return (
		<>
			<span
				aria-hidden
				className={cn(
					"-mb-px inline-block size-2.5 rounded-[2px] align-middle",
					color === "white" ? "border-border bg-background border" : "bg-foreground"
				)}
			/>
			{silent ? null : <span className="sr-only">{color}</span>}
		</>
	);
}
