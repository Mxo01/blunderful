import { describe, expect, it } from "vite-plus/test";
import { axisProps, gridProps } from "./chart-config";

describe("chart-config", () => {
	it("exposes the axis styling", () => {
		// GIVEN the axis props
		// WHEN inspecting them
		// THEN they match the chart text tokens
		expect(axisProps).toEqual({
			stroke: "var(--chart-text)",
			fontSize: 10,
			tickLine: false,
			axisLine: false
		});
	});

	it("exposes the grid styling", () => {
		// GIVEN the grid props
		// WHEN inspecting them
		// THEN they match the dashed grid tokens
		expect(gridProps).toEqual({
			stroke: "var(--chart-grid)",
			strokeDasharray: "3 3",
			vertical: false
		});
	});
});
