import { describe, expect, it } from "vite-plus/test";
import { formatPercent } from "@/lib/format";

describe("smoke", () => {
	it("formats a percentage", () => {
		expect(formatPercent(46.4)).toBe("46%");
	});
});
