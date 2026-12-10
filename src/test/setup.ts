import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vite-plus/test";
import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));

afterEach(() => {
	cleanup();
	server.resetHandlers();
	localStorage.clear();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

afterAll(() => server.close());
