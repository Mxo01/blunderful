import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface ClearableOption {
	value: string;
	label: string;
	icon?: ReactNode;
}

interface ClearableSelectProps {
	ariaLabel: string;
	placeholder: string;
	value: string;
	options: ClearableOption[];
	className?: string;
	onChange: (value: string) => void;
}

/**
 * A filter with no "All" entry: an empty value means everything, and the X on
 * the trigger clears it. Used by the games table and by the comparison sheet so
 * the two behave the same.
 */
export function ClearableSelect({
	ariaLabel,
	placeholder,
	value,
	options,
	className,
	onChange
}: ClearableSelectProps) {
	const selected = options.find((option) => option.value === value);

	return (
		<div className="flex items-center">
			<Select
				value={value}
				onValueChange={onChange}
			>
				<SelectTrigger
					size="sm"
					className={cn(selected && "rounded-r-none", className)}
					aria-label={ariaLabel}
				>
					<span className={cn("truncate", !selected && "text-muted-foreground")}>
						{selected ? selected.label : placeholder}
					</span>
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem
							key={option.value}
							value={option.value}
						>
							<span className="flex items-center gap-2">
								{option.icon}
								{option.label}
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{selected ? (
				<button
					type="button"
					onClick={() => onChange("all")}
					aria-label={`Clear ${ariaLabel.replace("Filter by ", "")} filter`}
					className="focus-ring border-input text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-7 shrink-0 items-center justify-center rounded-r-md border border-l-0 transition-colors"
				>
					<X
						className="size-3.5"
						aria-hidden
					/>
				</button>
			) : null}
		</div>
	);
}
