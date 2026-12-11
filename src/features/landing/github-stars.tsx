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

/**
 * The closing CTA's GitHub link: mark and label, a hairline divider, then the
 * count and gold star. The pill is a fixed 184px so `justify-between` can split
 * the leftover evenly around the divider instead of letting it ride on the
 * metric. A longer count eats that leftover from both gaps, and past a handful
 * of digits the star shifts; that is the cost of the fixed box.
 */
export function GitHubStars() {
	const stars = useStarCount();

	return (
		<Button
			asChild
			variant="outline"
			size="sm"
			className="w-[184px] justify-between"
		>
			<a
				href={GITHUB_REPO_URL}
				target="_blank"
				rel="noreferrer noopener"
				aria-label={stars === null ? "Star on GitHub" : `Star on GitHub, ${stars} stars`}
			>
				<span className="inline-flex items-center gap-1.5">
					<GitHubMark className="size-3.5" />
					<span>Star on GitHub</span>
				</span>
				<span
					className="bg-current h-4 w-px opacity-20"
					aria-hidden
				/>
				<span
					className="inline-flex items-center gap-0.5"
					aria-hidden
				>
					<span className="tabular-nums">{stars === null ? "" : COUNT_FORMAT.format(stars)}</span>
					<Star className="size-3.5 fill-warning text-warning" />
				</span>
			</a>
		</Button>
	);
}
