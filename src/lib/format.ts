import type { Game } from "./chesscom/types";

export function formatDate(timestamp: number) {
	return new Intl.DateTimeFormat("en-GB", {
		day: "2-digit",
		month: "short",
		year: "2-digit"
	}).format(new Date(timestamp));
}

export function formatDayMonth(timestamp: number) {
	return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(
		new Date(timestamp)
	);
}

export function formatMonthYear(timestamp: number) {
	return new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit" }).format(
		new Date(timestamp)
	);
}

export function formatTime(timestamp: number) {
	return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(
		new Date(timestamp)
	);
}

export function relativeDays(timestamp: number) {
	const days = Math.floor((Date.now() - timestamp) / 86_400_000);
	if (days <= 0) return "today";
	if (days === 1) return "yesterday";
	if (days < 30) return `${days} days ago`;
	const months = Math.floor(days / 30);
	return months === 1 ? "a month ago" : `${months} months ago`;
}

export function formatPercent(value: number | null, digits = 0) {
	if (value === null || Number.isNaN(value)) return "n/a";
	return `${value.toFixed(digits)}%`;
}

export function formatSigned(value: number) {
	return `${value > 0 ? "+" : ""}${Math.round(value)}`;
}

export function formatDecimal(value: number | null, digits = 1) {
	if (value === null || Number.isNaN(value)) return "n/a";
	return value.toFixed(digits);
}

export function formatClock(seconds: number | null) {
	if (seconds === null || seconds < 0) return "n/a";
	const minutes = Math.floor(seconds / 60);
	const rest = Math.round(seconds % 60);
	return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function opponentLabel(game: Game) {
	return `${game.opponent} (${game.opponentRating})`;
}

export function resultLabel(game: Game) {
	if (game.outcome === "win") return "Won";
	if (game.outcome === "loss") return game.flagged ? "Flagged" : "Lost";
	return "Drawn";
}

export function timeClassLabel(value: Game["timeClass"]) {
	return value.charAt(0).toUpperCase() + value.slice(1);
}
