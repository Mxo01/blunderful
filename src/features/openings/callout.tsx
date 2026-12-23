import { Lightbulb } from "lucide-react";
import type { ReactNode } from "react";

/** Warning-tinted callout card with the bulb icon for drill hints. */
export function HintCallout({ children }: { children: ReactNode }) {
	return (
		<div className="border-warning/35 bg-warning/10 flex items-start gap-3 rounded-xl border p-3 shadow-xs">
			<span
				aria-hidden
				className="bg-warning/20 text-warning flex size-7 shrink-0 items-center justify-center rounded-lg"
			>
				<Lightbulb
					className="size-4"
					aria-hidden
				/>
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<p className="text-xs font-semibold tracking-[0.14em] uppercase sm:text-[11px]">Hint</p>
				<p className="text-foreground text-[15px] leading-relaxed sm:text-sm">{children}</p>
			</div>
		</div>
	);
}
