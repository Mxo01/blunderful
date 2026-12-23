import { describe, expect, it } from "vite-plus/test";
import { CARD_HOVER_SHADOW_CLASS, CARD_STAGGER_MS, STAGGER } from "./motion";

const EXPECTED_STAGGER = [0, 90, 140, 200];
const EXPECTED_CARD_STAGGER_MS = 70;
const EXPECTED_CARD_HOVER_SHADOW_CLASS =
	"group-hover:shadow-[0_10px_28px_-12px_rgb(0_0_0/0.16)] dark:group-hover:shadow-[0_10px_28px_-12px_rgb(0_0_0/0.09)]";

describe("motion constants", () => {
	it("exposes the shared stagger rhythm", () => {
		// GIVEN the motion module
		const testSubject = { STAGGER, CARD_STAGGER_MS, CARD_HOVER_SHADOW_CLASS };

		// WHEN its constants are read
		// THEN they match the landing page rhythm
		expect(testSubject.STAGGER).toEqual(EXPECTED_STAGGER);
		expect(testSubject.CARD_STAGGER_MS).toBe(EXPECTED_CARD_STAGGER_MS);
		expect(testSubject.CARD_HOVER_SHADOW_CLASS).toBe(EXPECTED_CARD_HOVER_SHADOW_CLASS);
	});
});
