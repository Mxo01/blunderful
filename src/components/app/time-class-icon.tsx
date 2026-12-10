import { CalendarDays, Rabbit, Turtle, Zap } from "lucide-react";
import type { TimeClass } from "@/lib/chesscom/types";
import { timeClassLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Speed, drawn: a rabbit is bullet, a bolt is blitz, a turtle is rapid. */
export const TIME_CLASS_ICON = {
	bullet: Rabbit,
	blitz: Zap,
	rapid: Turtle,
	daily: CalendarDays
} as const;

/** The cadence as a chip: icon and name, small enough for a table row. */
export function CadenceChip({
	timeClass,
	className
}: {
	timeClass: TimeClass;
	className?: string;
}) {
	const Icon = TIME_CLASS_ICON[timeClass];

	return (
		<span
			className={cn(
				"border-border text-muted-foreground inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] leading-none whitespace-nowrap",
				className
			)}
		>
			<Icon
				className="size-3"
				aria-hidden
			/>
			{timeClassLabel(timeClass)}
		</span>
	);
}
