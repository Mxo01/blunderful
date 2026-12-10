import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ChartCardProps {
	title: ReactNode;
	description?: string;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	bodyClassName?: string;
}

export function ChartCard({
	title,
	description,
	action,
	children,
	className,
	bodyClassName
}: ChartCardProps) {
	return (
		<Card className={cn("gap-3 pb-4", className)}>
			<CardHeader className="flex-row items-start justify-between gap-3">
				<div className="flex flex-col gap-1">
					<CardTitle>{title}</CardTitle>
					{description ? <CardDescription>{description}</CardDescription> : null}
				</div>
				{action}
			</CardHeader>
			<CardContent className={cn("min-w-0", bodyClassName)}>{children}</CardContent>
		</Card>
	);
}
