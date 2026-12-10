import { Zap } from "lucide-react";
import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { KpiCard } from "./kpi-card";

describe("KpiCard", () => {
	it("renders label, value, hint and icon", () => {
		// GIVEN a card with every slot filled
		// WHEN rendering
		const testSubject = renderWithProviders(
			<KpiCard
				label="Games"
				value={<span>42</span>}
				hint="last month"
				icon={Zap}
				className="custom"
			/>
		);

		// THEN the label, value and hint are read and the icon is decorative
		expect(testSubject.getByText("Games")).toBeInTheDocument();
		expect(testSubject.getByText("42")).toBeInTheDocument();
		expect(testSubject.getByText("last month")).toBeInTheDocument();
		const icon = testSubject.container.querySelector("svg");
		expect(icon).toHaveAttribute("aria-hidden", "true");
		expect(testSubject.container.firstElementChild).toHaveClass("custom");
	});

	it("renders without icon, hint or class", () => {
		// GIVEN a card with only the required slots
		// WHEN rendering
		const testSubject = renderWithProviders(
			<KpiCard
				label="Accuracy"
				value="81%"
			/>
		);

		// THEN the label and value are read and nothing else is drawn
		expect(testSubject.getByText("Accuracy")).toBeInTheDocument();
		expect(testSubject.getByText("81%")).toBeInTheDocument();
		expect(testSubject.container.querySelector("svg")).toBeNull();
	});
});
