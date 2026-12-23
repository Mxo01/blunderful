import { TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";

/** Shared loading skeleton for the openings pages. */
export function OpeningsLoading() {
	return (
		<output
			aria-label="Loading openings"
			className="flex flex-col gap-3"
		>
			<div className="bg-muted/60 h-10 w-full animate-pulse rounded-lg" />
			<div className="bg-muted/50 h-14 w-full animate-pulse rounded-lg" />
			<div className="bg-muted/50 h-14 w-full animate-pulse rounded-lg" />
			<div className="bg-muted/50 h-14 w-full animate-pulse rounded-lg" />
		</output>
	);
}

/** Shared error state with a retry action for the openings pages. */
export function OpeningsError({ message, onRetry }: { message: string; onRetry: () => void }) {
	return (
		<EmptyState
			icon={TriangleAlert}
			title="Openings did not load"
			body={message}
			action={
				<Button
					className="h-11 text-sm sm:h-9"
					onClick={onRetry}
				>
					Try again
				</Button>
			}
		/>
	);
}
