import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { ChartCard } from "./chart-card";

describe("ChartCard", () => {
	it("renders title, description, action and body", () => {
		// GIVEN a card with every slot filled
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartCard
				title="Win rate"
				description="By month"
				action={<button type="button">Expand</button>}
				className="custom"
				bodyClassName="body-custom"
			>
				<p>chart</p>
			</ChartCard>
		);

		// THEN every part is readable
		expect(testSubject.getByText("Win rate")).toBeInTheDocument();
		expect(testSubject.getByText("By month")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Expand" })).toBeInTheDocument();
		expect(testSubject.getByText("chart")).toBeInTheDocument();
		expect(testSubject.container.querySelector(".body-custom")).toBeInTheDocument();
	});

	it("renders without description or action", () => {
		// GIVEN a card with only a title and body
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ChartCard title="Win rate">
				<p>chart</p>
			</ChartCard>
		);

		// THEN only the title and body are drawn
		expect(testSubject.getByText("Win rate")).toBeInTheDocument();
		expect(testSubject.getByText("chart")).toBeInTheDocument();
		expect(testSubject.queryByRole("button")).toBeNull();
	});
});
