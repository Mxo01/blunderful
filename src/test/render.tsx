import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { TooltipProvider } from "@/components/ui/tooltip";

interface RenderOptions {
	route?: string;
}

/** Renders a component with the providers the app always has at the top. */
export function renderWithProviders(ui: ReactElement, { route = "/" }: RenderOptions = {}) {
	return render(
		<MemoryRouter initialEntries={[route]}>
			<TooltipProvider>{ui}</TooltipProvider>
		</MemoryRouter>
	);
}
