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
 * The closing CTA's GitHub link: mark, visible label, count, gold star. The
 * count is the only live part, and it lands inside a reserved width so the star
 * never shifts when it arrives.
 */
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
				aria-label={stars === null ? "Star on GitHub" : `Star on GitHub, ${stars} stars`}
			>
				<GitHubMark className="size-3.5" />
				<span>Star on GitHub</span>
				<span
					className="inline-flex min-w-12 items-center gap-0.5"
					aria-hidden
				>
					<span className="tabular-nums">{stars === null ? "" : COUNT_FORMAT.format(stars)}</span>
					<Star className="size-3.5 fill-warning text-warning" />
				</span>
			</a>
		</Button>
	);
}
