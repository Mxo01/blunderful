import { Bug, Check, ChevronDown, Coffee, Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { LichessMark } from "@/components/app/lichess-mark";
import { RedditMark } from "@/components/app/reddit-mark";
import { Reveal } from "@/components/app/reveal";
import { XMark } from "@/components/app/x-mark";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { GITHUB_REPO_URL } from "@/lib/github";
import { GitHubStars } from "./github-stars";

const LICHESS_DONATE_URL = "https://lichess.org/donate";
const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/mxo01";
const ISSUE_URL = `${GITHUB_REPO_URL}/issues/new`;
const COPIED_RESET_MS = 2000;

const SHARE_TEXT =
	"Blunderful reads your public chess.com games and sends every one to a free Lichess analysis board.";
const REDDIT_TITLE = "Blunderful: your chess.com games, one click to a free Lichess analysis board";

const PAGE_URL = window.location.href;
const X_SHARE_URL = `https://x.com/intent/post?url=${encodeURIComponent(PAGE_URL)}&text=${encodeURIComponent(SHARE_TEXT)}`;
const REDDIT_SHARE_URL = `https://www.reddit.com/submit?url=${encodeURIComponent(PAGE_URL)}&title=${encodeURIComponent(REDDIT_TITLE)}`;

export function ClosingCta() {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const timer = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
		return () => window.clearTimeout(timer);
	}, [copied]);

	async function copyLink() {
		const clipboard: Clipboard | undefined = navigator.clipboard;
		if (!clipboard) return;
		try {
			await clipboard.writeText(PAGE_URL);
			setCopied(true);
		} catch {
			// Denied or blocked: no error UI, the label simply stays put.
		}
	}

	return (
		<section>
			<div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
				<Reveal>
					<p className="max-w-2xl text-sm leading-relaxed sm:text-base">
						Blunderful is only the middleman: no engine of ours, every game is handed to Lichess,
						which does the analysis. The point is the move from chess.com to Lichess, for players
						who keep their games on chess.com and want to analyse them there. The code ships under
						the MIT licence and stays open source, so feedback and contributions are welcome.
					</p>

					<div className="mt-6 flex flex-wrap items-center gap-2">
						<GitHubStars />
						<Button
							asChild
							variant="outline"
							size="sm"
						>
							<a
								href={ISSUE_URL}
								target="_blank"
								rel="noreferrer noopener"
							>
								<Bug
									className="size-3.5"
									aria-hidden
								/>
								Report a bug
							</a>
						</Button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="outline"
									size="sm"
								>
									{copied ? (
										<Check
											className="text-success size-3.5"
											aria-hidden
										/>
									) : (
										<Share2
											className="size-3.5"
											aria-hidden
										/>
									)}
									{/* "Copied" is wider than "Share": a shared slot keeps the pill from growing. */}
									<span className="grid">
										<span
											className="invisible col-start-1 row-start-1"
											aria-hidden
										>
											Copied
										</span>
										<span className="col-start-1 row-start-1">{copied ? "Copied" : "Share"}</span>
									</span>
									<ChevronDown
										className="size-3.5 opacity-60"
										aria-hidden
									/>
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="start"
								sideOffset={4}
							>
								<DropdownMenuItem onSelect={() => void copyLink()}>
									{copied ? (
										<Check
											className="text-success size-3.5"
											aria-hidden
										/>
									) : (
										<Copy
											className="size-3.5"
											aria-hidden
										/>
									)}
									Copy link
								</DropdownMenuItem>
								<DropdownMenuItem asChild>
									<a
										href={REDDIT_SHARE_URL}
										target="_blank"
										rel="noreferrer noopener"
									>
										<RedditMark className="size-3.5" />
										Share on Reddit
									</a>
								</DropdownMenuItem>
								<DropdownMenuItem asChild>
									<a
										href={X_SHARE_URL}
										target="_blank"
										rel="noreferrer noopener"
									>
										<XMark className="size-3.5" />
										Share on X
									</a>
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>

					<div className="mt-4 flex flex-wrap items-center gap-2">
						<a
							href={BUY_ME_A_COFFEE_URL}
							target="_blank"
							rel="noreferrer noopener"
							className="focus-ring bg-warning text-on-warning hover:bg-warning/90 inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium transition-all"
						>
							<Coffee
								className="size-4"
								aria-hidden
							/>
							Buy me a coffee
						</a>
						<Button asChild>
							<a
								href={LICHESS_DONATE_URL}
								target="_blank"
								rel="noreferrer noopener"
							>
								<LichessMark className="size-4" />
								Donate to Lichess
							</a>
						</Button>
					</div>

					<span
						className="sr-only"
						aria-live="polite"
					>
						{copied ? "Link copied to the clipboard" : ""}
					</span>
				</Reveal>
			</div>
		</section>
	);
}
