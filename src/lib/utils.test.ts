import { describe, expect, it } from "vite-plus/test";
import { cn } from "./utils";

describe("cn", () => {
	const cases: {
		name: string;
		inputs: Parameters<typeof cn>;
		expected: string;
	}[] = [
		{ name: "no input", inputs: [], expected: "" },
		{ name: "several class names", inputs: ["a", "b"], expected: "a b" },
		{ name: "falsy values", inputs: ["a", false, null, undefined, "b"], expected: "a b" },
		{ name: "a conditional object", inputs: [{ a: true, b: false }], expected: "a" },
		{ name: "a nested array", inputs: [["a", "b"]], expected: "a b" },
		{ name: "two conflicting tailwind classes", inputs: ["p-2", "p-4"], expected: "p-4" }
	];

	it.each(cases)("joins $name", ({ inputs, expected }) => {
		// GIVEN
		const testSubject = cn;

		// WHEN
		const result = testSubject(...inputs);

		// THEN
		expect(result).toBe(expected);
	});
});
