import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { OpeningsError, OpeningsLoading } from "./states";

const LOADING_LABEL = "Loading openings";
const LOADING_PLACEHOLDER_COUNT = 4;
const ERROR_TITLE = "Openings did not load";
const ERROR_MESSAGE = "Failed to load openings: HTTP 503";
const RETRY_LABEL = "Try again";

describe("OpeningsLoading", () => {
	it("announces the loading state with its pulse placeholders", () => {
		// GIVEN the shared loading skeleton

		// WHEN it renders
		const testSubject = renderWithProviders(<OpeningsLoading />);

		// THEN it exposes the accessible loading label with four placeholder rows
		const status = testSubject.getByRole("status", { name: LOADING_LABEL });
		expect(status).toBeInTheDocument();
		expect(status.querySelectorAll("div")).toHaveLength(LOADING_PLACEHOLDER_COUNT);
	});
});

describe("OpeningsError", () => {
	it("shows the title and message and invokes the retry action on click", () => {
		// GIVEN a failing load with a retry callback
		const onRetry = vi.fn();
		const testSubject = renderWithProviders(
			<OpeningsError
				message={ERROR_MESSAGE}
				onRetry={onRetry}
			/>
		);

		// THEN the error title and message are shown and retry has not run yet
		expect(testSubject.getByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(ERROR_MESSAGE)).toBeInTheDocument();
		expect(onRetry).not.toHaveBeenCalled();

		// WHEN the visitor clicks the retry button
		fireEvent.click(testSubject.getByRole("button", { name: RETRY_LABEL }));

		// THEN the retry callback runs once
		expect(onRetry).toHaveBeenCalledTimes(1);
	});
});
