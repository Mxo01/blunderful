import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import { TopBar } from "@/components/app/top-bar";
import { AppShell } from "./shell";
import { LandingPage } from "@/features/landing/page";

// The dashboard and the history pull Recharts: loading them eagerly would put
// half a megabyte in front of the hero.
const OverviewPage = lazy(() =>
	import("@/features/dashboard/page").then((module) => ({ default: module.OverviewPage }))
);
const HistoryPage = lazy(() =>
	import("@/features/history/page").then((module) => ({ default: module.HistoryPage }))
);
const LearnListPage = lazy(() =>
	import("@/features/learn/list-page").then((module) => ({ default: module.LearnListPage }))
);
const PiecesPage = lazy(() =>
	import("@/features/learn/pieces-page").then((module) => ({ default: module.PiecesPage }))
);
const LearnPlayerPage = lazy(() =>
	import("@/features/learn/player-page").then((module) => ({ default: module.LearnPlayerPage }))
);
const OpeningsBrowsePage = lazy(() =>
	import("@/features/openings/browse-page").then((module) => ({
		default: module.OpeningsBrowsePage
	}))
);
const OpeningDetailPage = lazy(() =>
	import("@/features/openings/detail-page").then((module) => ({
		default: module.OpeningDetailPage
	}))
);
const OpeningsDrillPage = lazy(() =>
	import("@/features/openings/drill-page").then((module) => ({
		default: module.OpeningsDrillPage
	}))
);

const routeFallback = (
	<div className="flex min-h-dvh flex-col">
		<TopBar />
		<div className="mx-auto w-full max-w-4xl px-4 py-8">
			<div className="bg-muted/50 h-64 w-full animate-pulse rounded-xl" />
		</div>
	</div>
);

export const router = createBrowserRouter([
	{ path: "/", element: <LandingPage /> },
	{
		path: "/learn",
		element: (
			<Suspense fallback={routeFallback}>
				<LearnListPage />
			</Suspense>
		)
	},
	{
		path: "/learn/pieces",
		element: (
			<Suspense fallback={routeFallback}>
				<PiecesPage />
			</Suspense>
		)
	},
	{
		path: "/learn/openings",
		element: (
			<Suspense fallback={routeFallback}>
				<OpeningsBrowsePage />
			</Suspense>
		)
	},
	{
		path: "/learn/openings/drill",
		element: (
			<Suspense fallback={routeFallback}>
				<OpeningsDrillPage />
			</Suspense>
		)
	},
	{
		path: "/learn/openings/:openingId",
		element: (
			<Suspense fallback={routeFallback}>
				<OpeningDetailPage />
			</Suspense>
		)
	},
	{
		path: "/learn/:lessonId",
		element: (
			<Suspense fallback={routeFallback}>
				<LearnPlayerPage />
			</Suspense>
		)
	},
	{
		path: "/u/:username",
		element: <AppShell />,
		children: [
			{ index: true, element: <OverviewPage /> },
			{ path: "games", element: <HistoryPage /> }
		]
	},
	{
		path: "*",
		element: (
			<Navigate
				to="/"
				replace
			/>
		)
	}
]);
