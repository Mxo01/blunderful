import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: ComponentProps<"input">) {
	return (
		<input
			type={type}
			data-slot="input"
			className={cn(
				"border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring/60 flex h-9 w-full min-w-0 rounded-md border px-3 py-1 text-base shadow-xs sm:text-sm transition-[color,box-shadow] outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
				className
			)}
			{...props}
		/>
	);
}

export { Input };
