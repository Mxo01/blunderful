import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface TooltipEntry {
	name?: string | number;
	value?: string | number;
	color?: string;
	dataKey?: string | number;
}

interface ChartTooltipProps {
	active?: boolean;
	payload?: TooltipEntry[];
	label?: string | number;
	format?: (value: number) => string;
	formats?: Record<string, (value: number) => string>;
	heading?: (label: string) => string;
}

export function ChartTooltip({
	active,
	payload,
	label,
	format,
	formats,
	heading
}: ChartTooltipProps) {
	if (!active || !payload || payload.length === 0) return null;

	return (
		<div className="border-border bg-popover text-popover-foreground rounded-lg border px-2.5 py-2 text-[11px] shadow-lg">
			{label !== undefined ? (
				<p className="text-muted-foreground mb-1 font-medium">
					{heading ? heading(String(label)) : String(label)}
				</p>
			) : null}
			<div className="flex flex-col gap-0.5">
				{payload.map((entry, index) => {
					const key = entry.dataKey === undefined ? undefined : String(entry.dataKey);
					const formatter = (key ? formats?.[key] : undefined) ?? format;
					return (
						<div
							key={`${entry.name ?? index}`}
							className="flex items-center gap-1.5"
						>
							<span
								className="size-1.5 rounded-full"
								style={{ backgroundColor: entry.color }}
								aria-hidden
							/>
							<span className="text-muted-foreground">{entry.name}</span>
							<span className="num ml-auto font-medium">
								{typeof entry.value === "number"
									? (formatter?.(entry.value) ?? String(entry.value))
									: String(entry.value ?? "")}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

export function ChartFrame({ children, className }: { children: ReactNode; className?: string }) {
	return <div className={cn("h-[210px] w-full", className)}>{children}</div>;
}
