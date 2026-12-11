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

/** Without a label it is the header chip: mark, count, star. With one, the count row. */
export function GitHubStars({ label }: { label?: string }) {
	const stars = useStarCount();
	const name = label ?? "Blunderful on GitHub";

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
				aria-label={stars === null ? name : `${name}, ${stars} stars`}
			>
				<GitHubMark className="size-3.5" />
				{label ? <span>{label}</span> : null}
				{/* Mark first, then one metric group with the star glued to the number and
				    a reserved width so a count that arrives never detaches it. */}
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
