import { User } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Chess.com avatar, with the placeholder when the account has none (or blocks it). */
export function PlayerAvatar({ src, className }: { src?: string | null; className?: string }) {
	const [failed, setFailed] = useState(false);
	const frame = cn(
		"border-border bg-muted flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border",
		className
	);

	if (!src || failed) {
		return (
			<div className={frame}>
				<User
					className="text-muted-foreground size-5"
					aria-hidden
				/>
			</div>
		);
	}

	return (
		<div className={frame}>
			<img
				src={src}
				alt=""
				referrerPolicy="no-referrer"
				loading="lazy"
				decoding="async"
				onError={() => setFailed(true)}
				className="size-full object-cover"
			/>
		</div>
	);
}
