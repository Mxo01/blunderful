const STORAGE_KEY = "blunderful:v1:learn:sound";

export type SoundKind = "move" | "capture";

const SOUND_URLS: Readonly<Record<SoundKind, string>> = {
	move: "/sounds/move.mp3",
	capture: "/sounds/capture.mp3"
};

interface SoundSetting {
	muted: boolean;
}

let mutedCache: boolean | null = null;
const players: Partial<Record<SoundKind, HTMLAudioElement>> = {};

function parseMuted(raw: string | null): boolean {
	if (!raw) return false;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (typeof parsed !== "object" || parsed === null || !("muted" in parsed)) return false;
		return (parsed as { muted: unknown }).muted === true;
	} catch {
		return false;
	}
}

function readStoredMuted(): boolean {
	try {
		return parseMuted(localStorage.getItem(STORAGE_KEY));
	} catch {
		return false;
	}
}

export function readSoundMuted(): boolean {
	if (mutedCache === null) mutedCache = readStoredMuted();
	return mutedCache;
}

export function setSoundMuted(muted: boolean): void {
	mutedCache = muted;
	try {
		const setting: SoundSetting = { muted };
		localStorage.setItem(STORAGE_KEY, JSON.stringify(setting));
	} catch {
		// Storage full or disabled: mute still applies for this session.
	}
}

function playerFor(kind: SoundKind): HTMLAudioElement | null {
	const existing = players[kind];
	if (existing) return existing;
	if (typeof Audio === "undefined") return null;
	try {
		const player = new Audio(SOUND_URLS[kind]);
		player.preload = "auto";
		players[kind] = player;
		return player;
	} catch {
		return null;
	}
}

export function playMoveSound(kind: SoundKind): void {
	if (readSoundMuted()) return;
	try {
		const player = playerFor(kind);
		if (!player) return;
		player.currentTime = 0;
		void player.play().catch(() => undefined);
	} catch {
		// Sound is decorative: playback failure stays silent instead of breaking the lesson.
	}
}
