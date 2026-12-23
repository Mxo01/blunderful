import { describe, expect, it } from "vite-plus/test";
import { CARD_REVEAL_BATCH, CARD_REVEAL_STAGGER_MS, STAGGER } from "./motion";

const EXPECTED_STAGGER = [0, 90, 140, 200];
const EXPECTED_CARD_REVEAL_BATCH = 8;
const EXPECTED_CARD_REVEAL_STAGGER_MS = 50;

describe("openings motion constants", () => {
	it("exposes the shared stagger and the capped card reveal rhythm", () => {
		// GIVEN the openings motion module
		const testSubject = { STAGGER, CARD_REVEAL_BATCH, CARD_REVEAL_STAGGER_MS };

		// WHEN its constants are read
		// THEN they match the landing rhythm and the capped reveal batch
		expect(testSubject.STAGGER).toEqual(EXPECTED_STAGGER);
		expect(testSubject.CARD_REVEAL_BATCH).toBe(EXPECTED_CARD_REVEAL_BATCH);
		expect(testSubject.CARD_REVEAL_STAGGER_MS).toBe(EXPECTED_CARD_REVEAL_STAGGER_MS);
	});
});
