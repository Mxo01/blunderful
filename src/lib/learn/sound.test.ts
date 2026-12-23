import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const SOUND_STORAGE_KEY = "blunderful:v1:learn:sound";
const MOVE_URL = "/sounds/move.mp3";
const CAPTURE_URL = "/sounds/capture.mp3";
const PRELOAD_VALUE = "auto";
const STORED_MUTED_TRUE = '{"muted":true}';
const STORED_MUTED_FALSE = '{"muted":false}';
const UNEXPECTED_PLAYER_MESSAGE = "expected a cached audio player";

class FakeAudio {
	static instances: FakeAudio[] = [];
	static playImpl: (() => Promise<void>) | null = null;
	static throwOnConstruct = false;

	preload = "";
	currentTime = 0;
	readonly src: string | undefined;
	readonly play = vi.fn(() => FakeAudio.playImpl?.() ?? Promise.resolve());

	constructor(src?: string) {
		if (FakeAudio.throwOnConstruct) throw new Error("audio unavailable");
		this.src = src;
		FakeAudio.instances.push(this);
	}
}

interface AudioOptions {
	play?: () => Promise<void>;
	constructorThrows?: boolean;
}

function installAudio(options: AudioOptions = {}): FakeAudio[] {
	FakeAudio.instances = [];
	FakeAudio.playImpl = options.play ?? null;
	FakeAudio.throwOnConstruct = options.constructorThrows ?? false;
	vi.stubGlobal("Audio", FakeAudio);
	return FakeAudio.instances;
}

async function loadSound(): Promise<typeof import("./sound")> {
	vi.resetModules();
	return import("./sound");
}

const STORED_MUTE_CASES: ReadonlyArray<{
	name: string;
	raw: string | null;
	expected: boolean;
}> = [
	{ name: "nothing stored", raw: null, expected: false },
	{ name: "an empty string", raw: "", expected: false },
	{ name: "invalid json", raw: "{not json", expected: false },
	{ name: "a non-object value", raw: "1", expected: false },
	{ name: "a null value", raw: "null", expected: false },
	{ name: "an object without muted", raw: '{"volume":1}', expected: false },
	{ name: "a non-boolean muted", raw: '{"muted":"true"}', expected: false },
	{ name: "muted false", raw: STORED_MUTED_FALSE, expected: false },
	{ name: "muted true", raw: STORED_MUTED_TRUE, expected: true }
];

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("readSoundMuted", () => {
	it.each(STORED_MUTE_CASES)(
		"returns $expected when storage holds $name",
		async ({ raw, expected }) => {
			// GIVEN
			if (raw !== null) localStorage.setItem(SOUND_STORAGE_KEY, raw);
			const { readSoundMuted: testSubject } = await loadSound();

			// WHEN
			const result = testSubject();

			// THEN
			expect(result).toBe(expected);
		}
	);

	it("returns false when storage refuses to be read", async () => {
		// GIVEN
		const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error("storage denied");
		});
		const { readSoundMuted: testSubject } = await loadSound();

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBe(false);
		expect(getItem).toHaveBeenCalled();
		getItem.mockRestore();
	});

	it("caches the first stored value across reads", async () => {
		// GIVEN
		localStorage.setItem(SOUND_STORAGE_KEY, STORED_MUTED_TRUE);
		const getItem = vi.spyOn(localStorage, "getItem");
		const { readSoundMuted: testSubject } = await loadSound();
		const first = testSubject();
		localStorage.setItem(SOUND_STORAGE_KEY, STORED_MUTED_FALSE);

		// WHEN
		const second = testSubject();

		// THEN
		expect(first).toBe(true);
		expect(second).toBe(true);
		expect(getItem).toHaveBeenCalledTimes(1);
		getItem.mockRestore();
	});
});

describe("setSoundMuted", () => {
	it("persists the setting and updates the cached value", async () => {
		// GIVEN
		const { readSoundMuted, setSoundMuted: testSubject } = await loadSound();

		// WHEN
		testSubject(true);

		// THEN
		expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe(STORED_MUTED_TRUE);
		expect(readSoundMuted()).toBe(true);

		// WHEN
		testSubject(false);

		// THEN
		expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe(STORED_MUTED_FALSE);
		expect(readSoundMuted()).toBe(false);
	});

	it("still applies the setting in this session when storage rejects writes", async () => {
		// GIVEN
		localStorage.setItem(SOUND_STORAGE_KEY, STORED_MUTED_FALSE);
		const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error("quota exceeded");
		});
		const { readSoundMuted, setSoundMuted: testSubject } = await loadSound();

		// WHEN
		const act = () => testSubject(true);

		// THEN
		expect(act).not.toThrow();
		expect(setItem).toHaveBeenCalledTimes(1);
		expect(readSoundMuted()).toBe(true);
		expect(localStorage.getItem(SOUND_STORAGE_KEY)).toBe(STORED_MUTED_FALSE);
		setItem.mockRestore();
	});
});

describe("playMoveSound", () => {
	it("does nothing when sound is muted", async () => {
		// GIVEN
		localStorage.setItem(SOUND_STORAGE_KEY, STORED_MUTED_TRUE);
		const instances = installAudio();
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		testSubject("move");

		// THEN
		expect(instances).toHaveLength(0);
	});

	it("does nothing when Audio is unavailable", async () => {
		// GIVEN
		vi.stubGlobal("Audio", undefined);
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		const act = () => testSubject("move");

		// THEN
		expect(act).not.toThrow();
	});

	it("plays the right sound for each kind", async () => {
		// GIVEN
		const instances = installAudio();
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		testSubject("move");

		// THEN
		expect(instances).toHaveLength(1);
		const movePlayer = instances.at(0);
		expect(movePlayer?.src).toBe(MOVE_URL);
		expect(movePlayer?.preload).toBe(PRELOAD_VALUE);
		expect(movePlayer?.currentTime).toBe(0);
		expect(movePlayer?.play).toHaveBeenCalledTimes(1);

		// WHEN
		testSubject("capture");

		// THEN
		expect(instances).toHaveLength(2);
		const capturePlayer = instances.at(1);
		expect(capturePlayer?.src).toBe(CAPTURE_URL);
		expect(capturePlayer?.play).toHaveBeenCalledTimes(1);
	});

	it("reuses the cached player per kind and rewinds it before playing", async () => {
		// GIVEN
		const instances = installAudio();
		const { playMoveSound: testSubject } = await loadSound();
		testSubject("move");
		const player = instances.at(0);
		if (!player) throw new Error(UNEXPECTED_PLAYER_MESSAGE);
		player.currentTime = 9;

		// WHEN
		testSubject("move");

		// THEN
		expect(instances).toHaveLength(1);
		expect(player.currentTime).toBe(0);
		expect(player.play).toHaveBeenCalledTimes(2);
	});

	it("stays silent when playback is rejected", async () => {
		// GIVEN
		const instances = installAudio({
			play: () => Promise.reject(new Error("autoplay blocked"))
		});
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		const act = () => testSubject("move");

		// THEN
		expect(act).not.toThrow();
		await Promise.resolve();
		await Promise.resolve();
		expect(instances.at(0)?.play).toHaveBeenCalledTimes(1);
	});

	it("stays silent when playback throws synchronously", async () => {
		// GIVEN
		const instances = installAudio({
			play: () => {
				throw new Error("playback blocked");
			}
		});
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		const act = () => testSubject("move");

		// THEN
		expect(act).not.toThrow();
		expect(instances.at(0)?.play).toHaveBeenCalledTimes(1);
	});

	it("stays silent when the audio player cannot be constructed", async () => {
		// GIVEN
		const instances = installAudio({ constructorThrows: true });
		const { playMoveSound: testSubject } = await loadSound();

		// WHEN
		const act = () => testSubject("capture");

		// THEN
		expect(act).not.toThrow();
		expect(instances).toHaveLength(0);
	});
});
