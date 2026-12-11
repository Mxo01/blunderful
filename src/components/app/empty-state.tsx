import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
	icon?: LucideIcon;
	title: string;
	body?: string | null;
	action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
	return (
		<div className="border-border flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
			{Icon ? (
				<div className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
					<Icon
						className="size-5"
						aria-hidden
					/>
				</div>
			) : null}
			<div className="flex flex-col gap-1">
				<p className="text-sm font-medium">{title}</p>
				{body ? <p className="text-muted-foreground max-w-sm text-xs">{body}</p> : null}
			</div>
			{action}
		</div>
	);
}
