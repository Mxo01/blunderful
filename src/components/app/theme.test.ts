import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useTheme } from "./theme";

const STORAGE_KEY = "blunderful:theme";
const DARK_CLASS = "dark";

function stubMatchMedia(matches: boolean) {
	vi.stubGlobal("matchMedia", () => ({ matches }));
}

function stubMatchMediaAbsent() {
	vi.stubGlobal("matchMedia", undefined);
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useTheme", () => {
	it("reads a stored light theme and applies it", () => {
		// GIVEN a stored light theme and a dark OS preference
		localStorage.setItem(STORAGE_KEY, "light");
		stubMatchMedia(false);

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the stored value wins and the document is not dark
		expect(testSubject.result.current.theme).toBe("light");
		expect(document.documentElement).not.toHaveClass(DARK_CLASS);
	});

	it("reads a stored dark theme and applies it", () => {
		// GIVEN a stored dark theme and a light OS preference
		localStorage.setItem(STORAGE_KEY, "dark");
		stubMatchMedia(true);

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the stored value wins and the document turns dark
		expect(testSubject.result.current.theme).toBe("dark");
		expect(document.documentElement).toHaveClass(DARK_CLASS);
	});

	it("falls back to a light OS preference for an unknown stored value", () => {
		// GIVEN an unrecognised stored value and a light OS preference
		localStorage.setItem(STORAGE_KEY, "solarized");
		stubMatchMedia(true);

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the OS preference wins
		expect(testSubject.result.current.theme).toBe("light");
	});

	it("falls back to dark when the OS does not prefer light", () => {
		// GIVEN no stored value and a non-light OS preference
		stubMatchMedia(false);

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the theme is dark
		expect(testSubject.result.current.theme).toBe("dark");
	});

	it("falls back to dark when matchMedia is unavailable", () => {
		// GIVEN no stored value and no matchMedia
		stubMatchMediaAbsent();

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the theme defaults to dark
		expect(testSubject.result.current.theme).toBe("dark");
	});

	it("falls back to the OS preference when reading storage throws", () => {
		// GIVEN storage that throws on read and a light OS preference
		stubMatchMedia(true);
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new Error("storage denied");
		});

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN it still resolves a theme from the OS
		expect(testSubject.result.current.theme).toBe("light");
	});

	it("applies the theme even when writing storage throws", () => {
		// GIVEN storage that throws on write and a dark OS preference
		stubMatchMedia(false);
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("storage denied");
		});

		// WHEN the hook mounts
		const testSubject = renderHook(() => useTheme());

		// THEN the theme is applied for the session
		expect(testSubject.result.current.theme).toBe("dark");
		expect(document.documentElement).toHaveClass(DARK_CLASS);
	});

	it("toggles the theme and persists it", () => {
		// GIVEN a stored light theme
		localStorage.setItem(STORAGE_KEY, "light");
		stubMatchMedia(false);
		const testSubject = renderHook(() => useTheme());

		// WHEN toggling once
		act(() => testSubject.result.current.toggleTheme());

		// THEN the theme is dark, applied and persisted
		expect(testSubject.result.current.theme).toBe("dark");
		expect(document.documentElement).toHaveClass(DARK_CLASS);
		expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");

		// WHEN toggling back
		act(() => testSubject.result.current.toggleTheme());

		// THEN it returns to light and persists that
		expect(testSubject.result.current.theme).toBe("light");
		expect(document.documentElement).not.toHaveClass(DARK_CLASS);
		expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
	});
});
