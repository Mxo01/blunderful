/** Stagger delays in ms, matching the landing page rhythm. */
export const STAGGER = [0, 90, 140, 200] as const;

/** Capped per-card reveal rhythm so long infinite-scroll batches feel light. */
export const CARD_REVEAL_BATCH = 8;
export const CARD_REVEAL_STAGGER_MS = 50;
