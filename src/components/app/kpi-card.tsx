import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface KpiCardProps {
	label: string;
	value: ReactNode;
	hint?: ReactNode;
	icon?: LucideIcon;
	className?: string;
}

export function KpiCard({ label, value, hint, icon: Icon, className }: KpiCardProps) {
	return (
		<div
			className={cn(
				"border-border bg-card flex flex-col justify-between gap-2 rounded-xl border p-4",
				className
			)}
		>
			<div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium">
				{Icon ? (
					<Icon
						className="size-3.5"
						aria-hidden
					/>
				) : null}
				{label}
			</div>
			<div className="num text-2xl leading-none font-semibold tracking-tight">{value}</div>
			{hint ? <div className="text-muted-foreground text-[11px] leading-tight">{hint}</div> : null}
		</div>
	);
}
