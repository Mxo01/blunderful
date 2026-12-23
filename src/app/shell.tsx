import { RefreshCw } from "lucide-react";
import { Suspense } from "react";
import { NavLink, Outlet, useParams } from "react-router";
import { PlayerAvatar } from "@/components/app/player-avatar";
import { TopBar } from "@/components/app/top-bar";
import { CompareSheet } from "@/features/dashboard/compare";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlayerProfile } from "@/lib/chesscom/client";
import { useGamesSync, type GamesState } from "./use-games";
import { usePlayerProfile } from "./use-player-profile";

const SYNCED_MONTHS = 12;

export function AppShell() {
	const { username = "" } = useParams();

	return (
		<div className="flex min-h-dvh flex-col">
			<TopBar />
			{/* Keyed so a different player in the URL starts from a clean sync state. */}
			<PlayerShell
				key={username}
				username={username}
			/>
		</div>
	);
}

function PlayerShell({ username }: { username: string }) {
	const state = useGamesSync(username, SYNCED_MONTHS);
	const profile = usePlayerProfile(username);

	return (
		<main className="flex-1">
			<div className="mx-auto max-w-6xl px-4 py-6 2xl:max-w-7xl">
				<PlayerHeader
					username={username}
					profile={profile}
					state={state}
				/>
				<PlayerTabs username={username} />
				<Suspense fallback={<PageFallback />}>
					<Outlet context={state} />
				</Suspense>
			</div>
		</main>
	);
}

interface PlayerHeaderProps {
	username: string;
	profile: PlayerProfile | null;
	state: GamesState;
}

function PageFallback() {
	return <div className="bg-muted/50 h-64 w-full animate-pulse rounded-xl" />;
}

function PlayerHeader({ username, profile, state }: PlayerHeaderProps) {
	const lastGame = state.games[0];

	return (
		<div className="mb-5 flex flex-wrap items-end justify-between gap-3">
			<div className="flex items-center gap-3">
				<PlayerAvatar src={profile?.avatar} />
				<div className="flex flex-col gap-1">
					<div className="flex items-center gap-2">
						{/* chess.com owns the spelling of a handle, so it wins over the URL. */}
						<h1 className="text-3xl font-semibold tracking-tight">
							{profile?.username ?? username}
						</h1>
						{profile?.title ? <Badge variant="outline">{profile.title}</Badge> : null}
					</div>
					<p className="text-muted-foreground text-xs">
						{state.status === "loading"
							? state.progress
								? `Syncing ${state.progress.month}…`
								: "Loading your games…"
							: lastGame
								? `${state.games.length} games in the last ${SYNCED_MONTHS} months`
								: "No games found"}
					</p>
				</div>
			</div>

			<div className="flex items-center gap-2">
				<CompareSheet
					me={profile?.username ?? username}
					games={state.games}
					defaultScope="all"
				/>
				<Button
					variant="outline"
					size="sm"
					onClick={() => state.refresh(true)}
					disabled={state.refreshing || state.status === "loading"}
				>
					<RefreshCw
						className={cn(
							"size-3.5",
							(state.refreshing || state.status === "loading") && "animate-spin"
						)}
						aria-hidden
					/>
					Refresh
				</Button>
			</div>
		</div>
	);
}

function PlayerTabs({ username }: { username: string }) {
	const tabs = [
		{ to: `/u/${encodeURIComponent(username)}`, label: "Overview", end: true },
		{ to: `/u/${encodeURIComponent(username)}/games`, label: "Games", end: false }
	];

	return (
		<nav
			aria-label="Sections"
			className="border-border mb-6 flex gap-1 border-b"
		>
			{tabs.map((tab) => (
				<NavLink
					key={tab.to}
					to={tab.to}
					end={tab.end}
					className={({ isActive }) =>
						cn(
							"-mb-px border-b-2 px-3 py-2 text-xs font-medium transition-colors",
							isActive
								? "border-primary text-foreground"
								: "text-muted-foreground hover:text-foreground border-transparent"
						)
					}
				>
					{tab.label}
				</NavLink>
			))}
		</nav>
	);
}
