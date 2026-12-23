import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { TopBar } from "./top-bar";

const HOME_HREF = "/";
const HOME_LABEL = "Blunderful";
const LEARN_HREF = "/learn";
const LEARN_LABEL = "Learn";
const PRIMARY_NAV_LABEL = "Primary";
const ACTIVE_LEARN_CLASS = "bg-muted";
const INACTIVE_LEARN_CLASS = "text-muted-foreground";
const THEME_TOGGLE_PATTERN = /Switch to (light|dark) theme/;
const LIGHT_TOGGLE_LABEL = "Switch to light theme";
const DARK_TOGGLE_LABEL = "Switch to dark theme";
const ACTIVE_ARIA_CURRENT = "page";

describe("TopBar", () => {
	it("links the brand home and shows an inactive Learn link", () => {
		// GIVEN the top bar rendered outside the Learn section
		// WHEN it renders
		const testSubject = renderWithProviders(<TopBar />);

		// THEN the brand points home with a decorative logo
		const home = testSubject.getByRole("link", { name: HOME_LABEL });
		expect(home).toHaveAttribute("href", HOME_HREF);
		expect(home.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

		// THEN the primary nav holds a Learn link that is not active
		const nav = testSubject.getByRole("navigation", { name: PRIMARY_NAV_LABEL });
		const learn = testSubject.getByRole("link", { name: LEARN_LABEL });
		expect(nav).toContainElement(learn);
		expect(learn).toHaveAttribute("href", LEARN_HREF);
		expect(learn).not.toHaveAttribute("aria-current");
		expect(learn).toHaveClass(INACTIVE_LEARN_CLASS);
		expect(learn.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it.each([LEARN_HREF, `${LEARN_HREF}/pieces`])(
		"marks Learn active on %s with its styling",
		(route) => {
			// GIVEN the top bar on a Learn route
			// WHEN it renders
			const testSubject = renderWithProviders(<TopBar />, { route });

			// THEN the Learn link carries the active style and aria-current
			const learn = testSubject.getByRole("link", { name: LEARN_LABEL });
			expect(learn).toHaveAttribute("aria-current", ACTIVE_ARIA_CURRENT);
			expect(learn).toHaveClass(ACTIVE_LEARN_CLASS);
		}
	);

	it("switches the theme and its label when the toggle is clicked", async () => {
		// GIVEN a visitor on the top bar
		const user = userEvent.setup();
		const testSubject = renderWithProviders(<TopBar />);
		const toggle = testSubject.getByRole("button", { name: THEME_TOGGLE_PATTERN });
		const initial = toggle.getAttribute("aria-label");
		expect(initial === LIGHT_TOGGLE_LABEL || initial === DARK_TOGGLE_LABEL).toBe(true);
		expect(toggle.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

		// WHEN the visitor clicks the theme toggle
		await user.click(toggle);

		// THEN the label offers the opposite theme and the icon stays decorative
		expect(toggle).toHaveAttribute(
			"aria-label",
			initial === LIGHT_TOGGLE_LABEL ? DARK_TOGGLE_LABEL : LIGHT_TOGGLE_LABEL
		);
		expect(toggle.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});
});
