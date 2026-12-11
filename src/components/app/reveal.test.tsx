import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { Reveal } from "./reveal";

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

const entries = (isIntersecting: boolean) => [{ isIntersecting }] as IntersectionObserverEntry[];

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("Reveal", () => {
	it("is visible immediately when IntersectionObserver is absent", () => {
		// GIVEN an environment without IntersectionObserver
		vi.stubGlobal("IntersectionObserver", undefined);

		// WHEN rendering a delay
		const testSubject = renderWithProviders(
			<Reveal delay={120}>
				<p>content</p>
			</Reveal>
		);

		// THEN the block is visible and carries the delay
		const wrapper = testSubject.getByText("content").closest<HTMLElement>("[data-visible]");
		expect(wrapper).toHaveAttribute("data-visible", "true");
		expect(wrapper?.style.getPropertyValue("--reveal-delay")).toBe("120ms");
	});

	it("starts hidden, reveals on intersect and never hides again", () => {
		// GIVEN a working IntersectionObserver
		const observers = stubIntersectionObserver();

		// WHEN rendering
		const testSubject = renderWithProviders(
			<Reveal>
				<p>content</p>
			</Reveal>
		);
		const observer = firstObserver(observers);

		// THEN it starts hidden and observes its element
		const wrapper = testSubject.getByText("content").closest<HTMLElement>("[data-visible]");
		expect(wrapper).toHaveAttribute("data-visible", "false");
		expect(observer.observe).toHaveBeenCalledWith(wrapper);
		expect(wrapper?.style.getPropertyValue("--reveal-delay")).toBe("0ms");

		// WHEN the observer reports an intersecting entry
		act(() => observer.callback(entries(true), {} as IntersectionObserver));

		// THEN it becomes visible
		expect(wrapper).toHaveAttribute("data-visible", "true");

		// WHEN a later non-intersecting entry arrives
		act(() => observer.callback(entries(false), {} as IntersectionObserver));

		// THEN it stays revealed instead of oscillating at the edge
		expect(wrapper).toHaveAttribute("data-visible", "true");

		// AND the observer is gone, so the loop cannot restart
		expect(observer.disconnect).toHaveBeenCalledTimes(1);
	});

	it("ignores an empty entry list and disconnects on unmount", () => {
		// GIVEN a working IntersectionObserver
		const observers = stubIntersectionObserver();
		const testSubject = renderWithProviders(<Reveal>content</Reveal>);
		const observer = firstObserver(observers);
		const wrapper = testSubject.getByText("content").closest<HTMLElement>("[data-visible]");

		// WHEN the observer fires with no entries
		act(() => observer.callback([], {} as IntersectionObserver));

		// THEN visibility is untouched
		expect(wrapper).toHaveAttribute("data-visible", "false");

		// WHEN unmounting
		testSubject.unmount();

		// THEN the observer is disconnected
		expect(observer.disconnect).toHaveBeenCalledTimes(1);
	});
});
