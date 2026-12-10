import userEvent from "@testing-library/user-event";
import { Route, Routes, useParams } from "react-router";
import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { UsernameForm } from "./username-form";

const EMPTY_ERROR = "Type a chess.com username first. We cannot look up nobody.";

function UsernameProbe() {
	const { username } = useParams();
	return <p>{username}</p>;
}

function renderForm() {
	return renderWithProviders(
		<Routes>
			<Route
				path="/"
				element={<UsernameForm />}
			/>
			<Route
				path="/u/:username"
				element={<UsernameProbe />}
			/>
		</Routes>
	);
}

describe("UsernameForm", () => {
	it("reports the inline error when submitted empty", async () => {
		// GIVEN an empty form
		const user = userEvent.setup();
		const testSubject = renderForm();
		const input = testSubject.getByLabelText("Your chess.com username");

		// WHEN the visitor submits without typing anything
		await user.click(testSubject.getByRole("button", { name: "Show my games" }));

		// THEN the error is announced and tied to the field
		const alert = testSubject.getByRole("alert");
		expect(alert).toHaveTextContent(EMPTY_ERROR);
		expect(input).toHaveAttribute("aria-invalid", "true");
		expect(input).toHaveAttribute("aria-describedby", alert.id);
	});

	it("treats a whitespace-only username as empty", async () => {
		// GIVEN a form filled with spaces
		const user = userEvent.setup();
		const testSubject = renderForm();

		// WHEN it is submitted
		await user.type(testSubject.getByLabelText("Your chess.com username"), "   ");
		await user.keyboard("{Enter}");

		// THEN the empty error is shown
		expect(testSubject.getByRole("alert")).toHaveTextContent(EMPTY_ERROR);
	});

	it.each([
		["a leading @", "@erik"],
		["surrounding whitespace", "  erik  "],
		["repeated @ signs", "@@erik"]
	])("navigates after stripping %s", async (_case, typed) => {
		// GIVEN a username typed the way visitors paste it
		const user = userEvent.setup();
		const testSubject = renderForm();
		const input = testSubject.getByLabelText("Your chess.com username");

		// WHEN the form is submitted with Enter
		await user.type(input, `${typed}{Enter}`);

		// THEN the route carries the normalised handle
		expect(await testSubject.findByText("erik")).toBeInTheDocument();
	});

	it("fills the field and focuses it when an example chip is clicked", async () => {
		// GIVEN a form showing an error
		const user = userEvent.setup();
		const testSubject = renderForm();
		await user.click(testSubject.getByRole("button", { name: "Show my games" }));
		expect(testSubject.getByRole("alert")).toBeInTheDocument();

		// WHEN the visitor picks an example
		await user.click(testSubject.getByRole("button", { name: "Use hikaru" }));

		// THEN the field holds the example, is focused and the error is gone
		const input = testSubject.getByLabelText("Your chess.com username");
		expect(input).toHaveValue("hikaru");
		expect(input).toHaveFocus();
		expect(testSubject.queryByRole("alert")).toBeNull();
	});

	it("reveals the submit arrow only while the field has text", async () => {
		// GIVEN an empty form with its decorative arrow hidden
		const user = userEvent.setup();
		const testSubject = renderForm();
		const arrow = testSubject.container.querySelector("svg");
		expect(arrow).toHaveClass("opacity-0");

		// AND an error from an earlier empty submit
		await user.click(testSubject.getByRole("button", { name: "Show my games" }));
		expect(testSubject.getByRole("alert")).toBeInTheDocument();

		// WHEN the visitor types a username
		await user.type(testSubject.getByLabelText("Your chess.com username"), "erik");

		// THEN the error clears and the arrow becomes visible
		expect(testSubject.queryByRole("alert")).toBeNull();
		expect(arrow).toHaveClass("opacity-100");
		expect(arrow).not.toHaveClass("opacity-0");
	});
});
