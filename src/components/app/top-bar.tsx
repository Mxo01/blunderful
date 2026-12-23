import { GraduationCap, Moon, Sun } from "lucide-react";
import { Link, NavLink } from "react-router";
import { Logo } from "@/components/app/logo";
import { useTheme } from "@/components/app/theme";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The one header every page shares: brand, Learn link and the theme switch. */
export function TopBar() {
	const { theme, toggleTheme } = useTheme();

	return (
		<header className="border-border/70 bg-background/85 supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40 border-b backdrop-blur-md">
			<div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:h-14">
				<Link
					to="/"
					className="focus-ring flex min-h-11 items-center gap-2 rounded-md sm:min-h-0"
				>
					<Logo className="size-6" />
					<span className="text-base font-semibold tracking-tight">Blunderful</span>
				</Link>
				<div className="ml-auto flex items-center gap-2">
					<nav
						aria-label="Primary"
						className="flex items-center"
					>
						<NavLink
							to="/learn"
							className={({ isActive }) =>
								cn(
									"focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors sm:min-h-0 sm:px-2.5 sm:py-1.5",
									isActive
										? "bg-muted text-foreground"
										: "text-muted-foreground hover:text-foreground"
								)
							}
						>
							<GraduationCap
								className="size-4"
								aria-hidden
							/>
							Learn
						</NavLink>
					</nav>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={toggleTheme}
						aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
						className="size-11 sm:size-8"
					>
						{theme === "dark" ? (
							<Sun
								className="size-5 sm:size-4"
								aria-hidden
							/>
						) : (
							<Moon
								className="size-5 sm:size-4"
								aria-hidden
							/>
						)}
					</Button>
				</div>
			</div>
		</header>
	);
}
