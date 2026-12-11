import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { GitHubMark } from "@/components/app/github-mark";
import { Button } from "@/components/ui/button";
import { fetchStars, GITHUB_REPO_URL, readCachedStars } from "@/lib/github";

const COUNT_FORMAT = new Intl.NumberFormat();

/**
 * The star count is decoration: a failure must never surface, so the anchor
 * simply renders without a number.
 */
function useStarCount() {
	const [stars, setStars] = useState(readCachedStars);

	useEffect(() => {
		if (stars !== null) return;

		const controller = new AbortController();
		fetchStars(controller.signal)
			.then((next) => {
				if (!controller.signal.aborted) setStars(next);
			})
			.catch(() => {
				// Rate limit, offline, bad payload: no count, no error UI.
			});

		return () => controller.abort();
	}, [stars]);

	return stars;
}

export function GitHubStars() {
	const stars = useStarCount();

	return (
		<Button
			asChild
			variant="outline"
			size="sm"
		>
			<a
				href={GITHUB_REPO_URL}
				target="_blank"
				rel="noreferrer noopener"
				aria-label={
					stars === null ? "Blunderful on GitHub" : `Blunderful on GitHub, ${stars} stars`
				}
			>
				<span className="inline-flex items-center gap-1">
					<GitHubMark className="size-3.5" />
					<Star
						className="size-3.5 fill-warning text-warning"
						aria-hidden
					/>
				</span>
				{/* Reserved width so the button does not resize when the count lands. */}
				<span
					className="inline-block min-w-8 text-right tabular-nums"
					aria-hidden
				>
					{stars === null ? "" : COUNT_FORMAT.format(stars)}
				</span>
			</a>
		</Button>
	);
}
