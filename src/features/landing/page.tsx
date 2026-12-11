import {
	type LucideIcon,
	ArrowUp,
	ChartNoAxesColumn,
	Check,
	Database,
	ExternalLink,
	EyeOff,
	History,
	Moon,
	Sun,
	Swords
} from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/app/logo";
import { Reveal } from "@/components/app/reveal";
import { useTheme } from "@/components/app/theme";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ClosingCta } from "./closing-cta";
import { GitHubStars } from "./github-stars";
import { Preview } from "./preview";
import { UsernameForm } from "./username-form";

const CURRENT_YEAR = new Date().getFullYear();

/** The staggering the whole page uses, in the order blocks land. */
const STAGGER = [0, 90, 140, 200] as const;

const TRUST = ["No account", "Free forever", "Nothing leaves your browser"];

interface CardItem {
	icon: LucideIcon;
	title: string;
	body: string;
}

const WHAT_YOU_GET: CardItem[] = [
	{
		icon: History,
		title: "All of it, in order",
		body: "Bullet, blitz, rapid, daily: wins, losses and the draws nobody mentions. The last twelve months of your public chess.com games, newest first."
	},
	{
		icon: ChartNoAxesColumn,
		title: "The numbers",
		body: "Win rate, rating by time class, accuracy where chess.com reports it, time losses, streaks, and what happens to you after a loss."
	},
	{
		icon: Swords,
		title: "One click to Lichess",
		body: "Every game links to the Lichess analysis board at its final position, engine ready. The part we could not build ourselves, borrowed for free."
	}
];

const STEPS = [
	{
		title: "Type your username",
		body: "That is the whole login. No password, no OAuth, no email. If the account is public on chess.com, we can read it."
	},
	{
		title: "We read the public chess.com API",
		body: "Twelve months of games, fetched one month at a time and kept in your browser. The current month goes stale after ten minutes, older ones after a month."
	},
	{
		title: "Open any game on Lichess",
		body: "The move list travels inside the link, so Lichess opens on the final position with the engine already on. No upload, no account there either."
	}
];

const WHAT_IT_DOES_NOT_DO: CardItem[] = [
	{
		icon: ExternalLink,
		title: "No engine in here",
		body: "Analysis is Stockfish running on Lichess, which is better funded and better tested than this. We do the bookkeeping and build the link."
	},
	{
		icon: Database,
		title: "No account, no database",
		body: "Nothing to sign up for and nothing to breach. Your username sits in the URL, the games in a local cache that expires on its own."
	},
	{
		icon: EyeOff,
		title: "No tracking",
		body: "No analytics, no cookies, no third-party scripts, no adverts. The only requests are the ones to chess.com, the star count from the public GitHub API, and the click you make to Lichess."
	}
];

function CardGrid({ items }: { items: CardItem[] }) {
	return (
		<div className="mt-10 grid gap-4 sm:grid-cols-3">
			{items.map((item, index) => (
				<Reveal
					key={item.title}
					delay={STAGGER[index]}
				>
					<div className="border-border bg-card h-full rounded-2xl border p-5">
						<div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
							<item.icon
								className="size-5"
								aria-hidden
							/>
						</div>
						<h3 className="mt-4 text-sm font-semibold">{item.title}</h3>
						<p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">{item.body}</p>
					</div>
				</Reveal>
			))}
		</div>
	);
}

function LandingHeader() {
	const { theme, toggleTheme } = useTheme();

	return (
		<header className="border-border/70 bg-background/85 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40 border-b backdrop-blur-md">
			<div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
				<Link
					to="/"
					className="focus-ring flex items-center gap-2 rounded-md"
				>
					<Logo className="size-6" />
					<span className="text-base font-semibold tracking-tight">Blunderful</span>
				</Link>
				<div className="ml-auto flex items-center gap-1">
					<GitHubStars />
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={toggleTheme}
						aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
					>
						{theme === "dark" ? (
							<Sun
								className="size-4"
								aria-hidden
							/>
						) : (
							<Moon
								className="size-4"
								aria-hidden
							/>
						)}
					</Button>
				</div>
			</div>
		</header>
	);
}

function Hero() {
	return (
		<section className="px-4 pt-16 pb-12 sm:pt-24 sm:pb-16">
			<div className="mx-auto flex max-w-3xl flex-col items-center text-center">
				<Reveal>
					<h1 className="font-display text-5xl leading-[0.95] tracking-tight sm:text-7xl">
						You lost again.
						<span className="text-danger mt-1 block italic">Let&rsquo;s look at where.</span>
					</h1>
				</Reveal>

				<Reveal delay={STAGGER[1]}>
					<p className="text-muted-foreground mt-5 max-w-xl text-base leading-relaxed sm:text-lg">
						Your public chess.com games, read into a win rate, a rating line and one click to a free
						engine review on Lichess.
					</p>
				</Reveal>

				<Reveal
					delay={STAGGER[2]}
					className="mt-8 w-full max-w-md"
				>
					<UsernameForm className="text-left" />
				</Reveal>

				<Reveal delay={STAGGER[3]}>
					<ul className="text-muted-foreground mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
						{TRUST.map((item) => (
							<li
								key={item}
								className="flex items-center gap-1.5"
							>
								<Check
									className="text-success size-3.5"
									aria-hidden
								/>
								{item}
							</li>
						))}
					</ul>
				</Reveal>
			</div>
		</section>
	);
}

export function LandingPage() {
	return (
		<div
			id="top"
			className="landing-surface flex min-h-dvh flex-col"
		>
			<LandingHeader />

			<main className="flex-1">
				<Hero />

				<section className="mx-auto max-w-5xl px-4 pb-16 sm:pb-24">
					<Reveal delay={STAGGER[2]}>
						<Preview />
					</Reveal>
				</section>

				<section className="border-border/70 border-y">
					<div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
						<Reveal>
							<h2 className="text-2xl font-semibold tracking-tight sm:text-4xl">What you get</h2>
						</Reveal>
						<Reveal delay={STAGGER[1]}>
							<p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-relaxed sm:text-base">
								Three things, and the number you came for: how bad it really is.
							</p>
						</Reveal>
						<CardGrid items={WHAT_YOU_GET} />
					</div>
				</section>

				<section>
					<div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
						<Reveal>
							<h2 className="text-2xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
						</Reveal>
						<Reveal delay={STAGGER[1]}>
							<p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-relaxed sm:text-base">
								No magic, no queue, no progress bar pretending to be a product.
							</p>
						</Reveal>
						<ol className="border-border divide-border mt-10 max-w-3xl divide-y border-t">
							{STEPS.map((step, index) => (
								<li
									key={step.title}
									className="grid grid-cols-[2rem_1fr] gap-4 py-5 sm:grid-cols-[3rem_1fr] sm:gap-6"
								>
									<span className="num text-danger pt-0.5 text-xs">{index + 1}</span>
									<div>
										<h3 className="text-sm font-semibold">{step.title}</h3>
										<p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
											{step.body}
										</p>
									</div>
								</li>
							))}
						</ol>
					</div>
				</section>

				<section className="border-border/70 border-y">
					<div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
						<Reveal>
							<h2 className="text-2xl font-semibold tracking-tight sm:text-4xl">
								What it does not do
							</h2>
						</Reveal>
						<Reveal delay={STAGGER[1]}>
							<p className="text-muted-foreground mt-3 max-w-2xl text-sm leading-relaxed sm:text-base">
								The shortest list of promises on the internet, because every one of them is true.
							</p>
						</Reveal>
						<ul className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2">
							{WHAT_IT_DOES_NOT_DO.map((item, index) => (
								<li key={item.title}>
									<Reveal
										delay={STAGGER[index]}
										className="flex gap-4"
									>
										<item.icon
											className="text-muted-foreground mt-0.5 size-5 shrink-0"
											aria-hidden
										/>
										<div>
											<h3 className="text-sm font-semibold">{item.title}</h3>
											<p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
												{item.body}
											</p>
										</div>
									</Reveal>
								</li>
							))}
						</ul>
					</div>
				</section>

				<ClosingCta />
			</main>

			<Separator />
			<footer>
				<div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs">
					<div className="text-muted-foreground flex items-center gap-2">
						<Logo className="size-4" />
						<span>© {CURRENT_YEAR} Blunderful</span>
					</div>
					<div className="text-muted-foreground flex flex-wrap items-center gap-4">
						<a
							href="https://www.chess.com"
							target="_blank"
							rel="noreferrer noopener"
							className="hover:text-foreground transition-colors"
						>
							chess.com
						</a>
						<a
							href="https://lichess.org"
							target="_blank"
							rel="noreferrer noopener"
							className="hover:text-foreground transition-colors"
						>
							lichess.org
						</a>
						<a
							href="#top"
							className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
						>
							Back to top
							<ArrowUp
								className="size-3"
								aria-hidden
							/>
						</a>
					</div>
				</div>
			</footer>
		</div>
	);
}
