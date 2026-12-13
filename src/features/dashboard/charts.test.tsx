import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { render } from "@testing-library/react";
import type { AccuracyPoint, OpeningRow, RatingPoint, ScoreBucket } from "@/lib/chesscom/stats";
import { formatDayMonth, formatMonthYear } from "@/lib/format";
import { AccuracyChart, CompareChart, OpeningChart, PerformanceChart, RatingChart } from "./charts";

const STUB = vi.hoisted(() => ({
	tick: Date.UTC(2025, 0, 10, 18, 30),
	nextYearTick: Date.UTC(2026, 1, 3, 9, 15),
	/** The float recharts actually produces for an axis tick. */
	axisTick: 25.299999999999997,
	payload: [
		{ name: "Rating", value: 1502.6, dataKey: "rating", color: "#chart-2" },
		{ name: "Average", value: 1490.4, dataKey: "average", color: "#chart-1" },
		{ name: "Games", value: 4, dataKey: "games", color: "#chart-4" },
		{ name: "Score", value: 62.4, dataKey: "score", color: "#chart-2" },
		{ name: "Accuracy", value: 81.25, dataKey: "accuracy", color: "#chart-4" },
		{ name: "Plain", value: "text", dataKey: "plain", color: "#chart-3" }
	]
}));

/**
 * Recharts needs a measured container to draw SVG, which happy-dom cannot
 * provide. The chart props are what this file owns: the stub renders the
 * formatters and the tooltip content so every callback actually runs.
 */
vi.mock("recharts", async () => {
	const React = await import("react");
	const Chart = ({ children }: { children?: ReactNode }) => (
		<div data-testid="chart">{children}</div>
	);
	const Blank = () => null;
	const Bar = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
	const Cell = ({ fill }: { fill?: string }) => (
		<span
			data-testid="cell"
			data-fill={fill}
		/>
	);
	const XAxis = ({ tickFormatter }: { tickFormatter?: (value: number) => string }) => (
		<span data-testid="x-axis">{tickFormatter?.(STUB.tick)}</span>
	);
	const YAxis = ({ tickFormatter }: { tickFormatter?: (value: number) => string }) => (
		<span data-testid="y-axis">{tickFormatter?.(STUB.axisTick)}</span>
	);
	const Tooltip = ({ content }: { content?: ReactNode }) => {
		if (!React.isValidElement(content)) return null;
		const element = content as ReactElement<Record<string, unknown>>;
		return React.cloneElement(element, {
			active: true,
			label: STUB.tick,
			payload: STUB.payload
		});
	};

	return {
		ResponsiveContainer: Chart,
		LineChart: Chart,
		BarChart: Chart,
		ComposedChart: Chart,
		CartesianGrid: Blank,
		Line: Blank,
		Bar,
		Cell,
		XAxis,
		YAxis,
		Tooltip
	};
});

function makeRatingPoint(overrides: Partial<RatingPoint> = {}): RatingPoint {
	return { at: STUB.tick, rating: 1500, average: 1495, ...overrides };
}

function makeAccuracyPoint(overrides: Partial<AccuracyPoint> = {}): AccuracyPoint {
	return { at: STUB.tick, accuracy: 81.25, ...overrides };
}

function makeOpeningRow(overrides: Partial<OpeningRow> = {}): OpeningRow {
	return {
		name: "Sicilian Defence",
		games: 4,
		wins: 2,
		losses: 1,
		draws: 1,
		score: 62.5,
		...overrides
	};
}

function makeBucket(overrides: Partial<ScoreBucket> = {}): ScoreBucket {
	return { label: "Mon", games: 4, score: 62.4, ...overrides };
}

describe("RatingChart", () => {
	it("uses month ticks when the window crosses a year boundary", () => {
		// GIVEN two points in different calendar years
		const data = [makeRatingPoint(), makeRatingPoint({ at: STUB.nextYearTick })];

		// WHEN the chart renders
		const testSubject = render(<RatingChart data={data} />);

		// THEN the axis formatter includes the year
		expect(testSubject.getByTestId("x-axis")).toHaveTextContent(formatMonthYear(STUB.tick));
	});

	it("uses day ticks when every point shares a year", () => {
		// GIVEN two points in the same calendar year
		const data = [makeRatingPoint(), makeRatingPoint({ at: STUB.tick + 86_400_000 })];

		// WHEN the chart renders
		const testSubject = render(<RatingChart data={data} />);

		// THEN the axis formatter omits the year
		expect(testSubject.getByTestId("x-axis")).toHaveTextContent(formatDayMonth(STUB.tick));
	});

	it("falls back to day ticks on an empty series and rounds the tooltip", () => {
		// GIVEN no rating points at all
		// WHEN the chart renders
		const testSubject = render(<RatingChart data={[]} />);

		// THEN the axis still formats with the day helper
		expect(testSubject.getByTestId("x-axis")).toHaveTextContent(formatDayMonth(STUB.tick));
		// AND the tooltip formats and heads with the rating helpers
		expect(testSubject.getByText("1503")).toBeInTheDocument();
		expect(testSubject.getAllByText(formatDayMonth(STUB.tick)).length).toBeGreaterThan(0);
	});

	it("fills its frame only when asked", () => {
		// GIVEN the chart rendered with and without the fill flag
		const testSubject = render(
			<RatingChart
				data={[makeRatingPoint()]}
				fill
			/>
		);
		const filledClass = testSubject.container.firstElementChild?.className ?? "";
		testSubject.unmount();
		const bare = render(<RatingChart data={[makeRatingPoint()]} />);
		const bareClass = bare.container.firstElementChild?.className ?? "";

		// THEN only the filled variant gets the growing class
		expect(filledClass).toContain("h-full");
		expect(bareClass).not.toContain("h-full");
	});
});

describe("OpeningChart", () => {
	it("colours each bar by score and formats the tooltip as a percentage", () => {
		// GIVEN openings in all three score bands
		const rows = [
			makeOpeningRow({ name: "Strong", score: 70 }),
			makeOpeningRow({ name: "Even", score: 50 }),
			makeOpeningRow({ name: "Weak", score: 30 })
		];

		// WHEN the chart renders
		const testSubject = render(<OpeningChart rows={rows} />);

		// THEN the cells use the matching chart colours
		expect(testSubject.getAllByTestId("cell").map((cell) => cell.dataset.fill)).toEqual([
			"var(--chart-2)",
			"var(--chart-3)",
			"var(--chart-1)"
		]);
		// AND the tooltip heading echoes the label and the value is a rounded percentage
		expect(testSubject.getByText(String(STUB.tick))).toBeInTheDocument();
		expect(testSubject.getByText("62%")).toBeInTheDocument();
	});
});

describe("PerformanceChart", () => {
	it("formats games and score separately in the tooltip", () => {
		// GIVEN a bucket with a null score and one with a score
		const buckets = [makeBucket(), makeBucket({ label: "Tue", games: 0, score: null })];

		// WHEN the chart renders with the default axis interval
		const testSubject = render(<PerformanceChart buckets={buckets} />);

		// THEN games are rounded integers and the score carries a percent sign
		expect(testSubject.getByText("4")).toBeInTheDocument();
		expect(testSubject.getByText("62%")).toBeInTheDocument();
	});

	it("hides every other label when asked", () => {
		// GIVEN the hourly variant
		// WHEN the chart renders with hideEvery
		const testSubject = render(
			<PerformanceChart
				buckets={[makeBucket()]}
				hideEvery={1}
			/>
		);

		// THEN both value axes format their ticks
		expect(testSubject.getAllByTestId("y-axis").map((axis) => axis.textContent)).toEqual([
			String(STUB.axisTick),
			`${STUB.axisTick}%`
		]);
	});
});

describe("AccuracyChart", () => {
	it("formats the tooltip with one decimal and heads with the date", () => {
		// GIVEN an accuracy point
		// WHEN the chart renders
		const testSubject = render(<AccuracyChart points={[makeAccuracyPoint()]} />);

		// THEN the tooltip keeps one decimal and the heading is the play date
		expect(testSubject.getByText("81.3%")).toBeInTheDocument();
		expect(testSubject.getAllByText(formatDayMonth(STUB.tick)).length).toBeGreaterThan(0);
		// AND the axis tick is rounded instead of printing the raw float
		expect(testSubject.getByTestId("y-axis").textContent).toBe("25.3");
	});
});

describe("CompareChart", () => {
	it("labels the two lines with the players and formats both axes", () => {
		// GIVEN one paired month
		const points = [{ at: STUB.tick, mine: 1500, theirs: 1600 }];

		// WHEN the comparison renders
		const testSubject = render(
			<CompareChart
				points={points}
				mineLabel="me"
				theirsLabel="rival"
			/>
		);

		// THEN the axis labels the month and the tooltip rounds the rating
		expect(testSubject.getByTestId("x-axis")).toHaveTextContent(formatMonthYear(STUB.tick));
		expect(testSubject.getByText("1503")).toBeInTheDocument();
		// AND the axis tick is rounded instead of printing the raw float
		expect(testSubject.getByTestId("y-axis").textContent).toBe("25.3");
	});
});

describe("CompareChart format", () => {
	it("lets the caller format the values, for accuracy", () => {
		// GIVEN a paired month and a custom formatter
		const points = [{ at: STUB.tick, mine: 81.25, theirs: 79.5 }];

		// WHEN the comparison renders
		const testSubject = render(
			<CompareChart
				points={points}
				mineLabel="me"
				theirsLabel="rival"
				format={(value) => `${value.toFixed(1)}%`}
			/>
		);

		// THEN the tooltip uses it
		expect(testSubject.getByText("1502.6%")).toBeInTheDocument();
	});
});
