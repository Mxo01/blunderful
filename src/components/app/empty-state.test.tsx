import { Zap } from "lucide-react";
import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
	it("renders icon, title, body and action", () => {
		// GIVEN an empty state with every slot filled
		// WHEN rendering
		const testSubject = renderWithProviders(
			<EmptyState
				icon={Zap}
				title="No games"
				body="Import a chess.com account to start."
				action={<button type="button">Import</button>}
			/>
		);

		// THEN the text is readable, the action reachable and the icon decorative
		expect(testSubject.getByText("No games")).toBeInTheDocument();
		expect(testSubject.getByText("Import a chess.com account to start.")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Import" })).toBeInTheDocument();
		expect(testSubject.container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("renders only a title", () => {
		// GIVEN an empty state with a title only
		// WHEN rendering
		const testSubject = renderWithProviders(<EmptyState title="No games" />);

		// THEN only the title is drawn
		expect(testSubject.getByText("No games")).toBeInTheDocument();
		expect(testSubject.container.querySelector("svg")).toBeNull();
		expect(testSubject.queryByRole("button")).toBeNull();
	});
});
