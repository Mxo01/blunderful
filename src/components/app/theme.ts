import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "blunderful:theme";

function readTheme(): Theme {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === "light" || stored === "dark") return stored;
	} catch {
		// Storage unavailable: fall through to the OS preference.
	}
	return typeof window.matchMedia === "function" &&
		window.matchMedia("(prefers-color-scheme: light)").matches
		? "light"
		: "dark";
}

function applyTheme(theme: Theme) {
	document.documentElement.classList.toggle("dark", theme === "dark");
}

export function useTheme() {
	const [theme, setTheme] = useState<Theme>(readTheme);

	useEffect(() => {
		applyTheme(theme);
		try {
			localStorage.setItem(STORAGE_KEY, theme);
		} catch {
			// Ignored: the theme still applies for this session.
		}
	}, [theme]);

	return {
		theme,
		toggleTheme: () => setTheme((current) => (current === "dark" ? "light" : "dark"))
	};
}
