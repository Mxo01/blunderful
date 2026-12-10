import { act, fireEvent } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { CountUp } from "./count-up";

const DURATION_MS = 1200;
const TARGET = 100;
const HALF_DURATION_MS = DURATION_MS / 2;
const MID_ANIMATION_MS = 100;
const SETTLE_MS = 1400;

interface ObserverInstance {
	callback: IntersectionObserverCallback;
	disconnect: ReturnType<typeof vi.fn<() => void>>;
	observe: ReturnType<typeof vi.fn<(target: Element) => void>>;
}

function stubIntersectionObserver() {
	const instances: ObserverInstance[] = [];
	class MockIntersectionObserver {
		readonly callback: IntersectionObserverCallback;
		readonly disconnect = vi.fn<() => void>();
		readonly observe = vi.fn<(target: Element) => void>();
		constructor(callback: IntersectionObserverCallback) {
			this.callback = callback;
			instances.push(this);
		}
	}
	vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
	return instances;
}

function firstObserver(observers: ObserverInstance[]) {
	const [observer] = observers;
	if (!observer) throw new Error("no IntersectionObserver was created");
	return observer;
}

function stubMatchMedia(matches: boolean) {
	vi.stubGlobal("matchMedia", () => ({ matches }));
}

const entries = (isIntersecting: boolean) => [{ isIntersecting }] as IntersectionObserverEntry[];

const format = (value: number) => String(Math.round(value));

const displayedValue = (container: HTMLElement) =>
	Number(container.querySelector("span")?.textContent);

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("CountUp", () => {
	it("shows the final value immediately without IntersectionObserver", () => {
		// GIVEN an environment without IntersectionObserver
		vi.stubGlobal("IntersectionObserver", undefined);
		stubMatchMedia(false);

		// WHEN rendering
		const testSubject = renderWithProviders(
			<CountUp
				value={TARGET}
				format={format}
			/>
		);

		// THEN the value is final and no observer was built
		expect(testSubject.getByText(String(TARGET))).toBeInTheDocument();
	});

	it("respects reduced motion by skipping the animation", () => {
		// GIVEN a working observer but a reduced-motion preference
		const observers = stubIntersectionObserver();
		stubMatchMedia(true);

		// WHEN rendering
		const testSubject = renderWithProviders(
			<CountUp
				value={TARGET}
				format={format}
			/>
		);

		// THEN the value is final and the effect returned before observing
		expect(testSubject.getByText(String(TARGET))).toBeInTheDocument();
		expect(observers).toHaveLength(0);
	});

	it("counts up from zero on intersect and stops at the value", () => {
		// GIVEN a working observer, no reduced-motion preference and a parent that can change the value
		const observers = stubIntersectionObserver();
		stubMatchMedia(false);
		function Harness() {
			const [value, setValue] = useState(TARGET);
			return (
				<>
					<button
						type="button"
						onClick={() => setValue(TARGET / 2)}
					>
						bump
					</button>
					<CountUp
						value={value}
						format={format}
					/>
				</>
			);
		}

		// WHEN rendering
		const testSubject = renderWithProviders(<Harness />);
		const observer = firstObserver(observers);

		// THEN it starts at zero
		expect(testSubject.getByText("0")).toBeInTheDocument();

		// WHEN a non-intersecting entry and an empty entry list arrive
		act(() => observer.callback(entries(false), {} as IntersectionObserver));
		act(() => observer.callback([], {} as IntersectionObserver));

		// THEN it stays at zero
		expect(testSubject.getByText("0")).toBeInTheDocument();

		// WHEN an intersecting entry arrives
		act(() => observer.callback(entries(true), {} as IntersectionObserver));

		// THEN the observer is released and the value is mid-flight after half the duration
		expect(observer.disconnect).toHaveBeenCalledTimes(1);
		act(() => {
			vi.advanceTimersByTime(HALF_DURATION_MS);
		});
		const midway = displayedValue(testSubject.container);
		expect(midway).toBeGreaterThan(0);
		expect(midway).toBeLessThan(TARGET);

		// WHEN the remaining duration elapses
		act(() => {
			vi.advanceTimersByTime(SETTLE_MS);
		});

		// THEN it lands exactly on the value
		expect(testSubject.getByText(String(TARGET))).toBeInTheDocument();

		// WHEN the observer fires again after the count started
		act(() => observer.callback(entries(true), {} as IntersectionObserver));

		// THEN it does not restart
		expect(testSubject.getByText(String(TARGET))).toBeInTheDocument();

		// WHEN the parent hands over a new value after the count finished
		fireEvent.click(testSubject.getByRole("button", { name: "bump" }));

		// THEN the effect bails out because it already started and no observer is added
		expect(testSubject.getByText(String(TARGET))).toBeInTheDocument();
		expect(observers).toHaveLength(1);
	});

	it("cancels a scheduled frame when unmounted mid-animation", () => {
		// GIVEN a mounted count that already started
		const observers = stubIntersectionObserver();
		stubMatchMedia(false);
		const cancelSpy = vi.spyOn(globalThis, "cancelAnimationFrame");
		const testSubject = renderWithProviders(
			<CountUp
				value={TARGET}
				format={format}
			/>
		);
		act(() => firstObserver(observers).callback(entries(true), {} as IntersectionObserver));

		// WHEN the animation is in flight and the component unmounts
		act(() => {
			vi.advanceTimersByTime(MID_ANIMATION_MS);
		});
		testSubject.unmount();

		// THEN the pending frame is cancelled
		expect(cancelSpy).toHaveBeenCalled();
	});

	it("disconnects without cancelling a frame when unmounted before intersect", () => {
		// GIVEN a mounted count that never became visible
		const observers = stubIntersectionObserver();
		stubMatchMedia(false);
		const cancelSpy = vi.spyOn(globalThis, "cancelAnimationFrame");
		const testSubject = renderWithProviders(
			<CountUp
				value={TARGET}
				format={format}
			/>
		);
		const observer = firstObserver(observers);

		// WHEN it unmounts
		testSubject.unmount();

		// THEN the observer disconnects and no frame had to be cancelled
		expect(observer.disconnect).toHaveBeenCalledTimes(1);
		expect(cancelSpy).not.toHaveBeenCalled();
	});
});
