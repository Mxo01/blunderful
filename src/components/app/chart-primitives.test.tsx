import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { ChartFrame, ChartTooltip } from "./chart-primitives";

describe("ChartTooltip", () => {
	it("renders nothing when inactive", () => {
		// GIVEN an inactive tooltip with a payload
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartTooltip
				active={false}
				payload={[{ name: "Wins", value: 3 }]}
			/>
		);

		// THEN nothing is drawn
		expect(testSubject.container).toBeEmptyDOMElement();
	});

	it("renders nothing without a payload", () => {
		// GIVEN an active tooltip with no payload at all
		// WHEN rendering
		const testSubject = renderWithProviders(<ChartTooltip active />);

		// THEN nothing is drawn
		expect(testSubject.container).toBeEmptyDOMElement();
	});

	it("renders nothing with an empty payload", () => {
		// GIVEN an active tooltip with an empty payload
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartTooltip
				active
				payload={[]}
			/>
		);

		// THEN nothing is drawn
		expect(testSubject.container).toBeEmptyDOMElement();
	});

	it("formats values with the per-key format, the shared format and raw strings", () => {
		// GIVEN a labelled tooltip with a heading and mixed payload values
		const payload = [
			{ name: "Wins", value: 12.345, color: "#ff0000", dataKey: "wins" },
			{ name: "Losses", value: 7, dataKey: "losses" },
			{ name: "Draws", value: "n/a", dataKey: "draws" }
		];
		const format = (value: number) => `${value} total`;
		const formats = { wins: (value: number) => `${value.toFixed(2)} pts` };

		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartTooltip
				active
				payload={payload}
				label="Jan"
				heading={(label) => `${label} 2026`}
				format={format}
				formats={formats}
			/>
		);

		// THEN the heading is transformed and every value uses the right formatter
		expect(testSubject.getByText("Jan 2026")).toBeInTheDocument();
		expect(testSubject.getByText("Wins")).toBeInTheDocument();
		expect(testSubject.getByText("12.35 pts")).toBeInTheDocument();
		expect(testSubject.getByText("Losses")).toBeInTheDocument();
		expect(testSubject.getByText("7 total")).toBeInTheDocument();
		expect(testSubject.getByText("Draws")).toBeInTheDocument();
		expect(testSubject.getByText("n/a")).toBeInTheDocument();
	});

	it("renders a plain label and raw numbers when no formatter is given", () => {
		// GIVEN a tooltip without heading or formatters and a nameless entry
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartTooltip
				active
				payload={[{ value: 5 }]}
				label="Week 3"
			/>
		);

		// THEN the label is shown untransformed and the number stays as-is
		expect(testSubject.getByText("Week 3")).toBeInTheDocument();
		expect(testSubject.getByText("5")).toBeInTheDocument();
	});

	it("renders an entry with an undefined value as an empty value", () => {
		// GIVEN a tooltip whose entry has no value
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartTooltip
				active
				payload={[{ name: "Unknown" }]}
			/>
		);

		// THEN the name is shown and the value is empty
		expect(testSubject.getByText("Unknown")).toBeInTheDocument();
		expect(testSubject.getByText("Unknown").parentElement?.lastElementChild).toHaveTextContent("");
	});
});

describe("ChartFrame", () => {
	it("renders its children in a sized frame", () => {
		// GIVEN a frame with a class
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartFrame className="custom">
				<p>chart</p>
			</ChartFrame>
		);

		// THEN the children render inside the frame
		expect(testSubject.getByText("chart")).toBeInTheDocument();
		expect(testSubject.container.firstElementChild).toHaveClass("custom");
	});
});
