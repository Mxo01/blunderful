import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router";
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

export const router = createBrowserRouter([
	{ path: "/", element: <LandingPage /> },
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
