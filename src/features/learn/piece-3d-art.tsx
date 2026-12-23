import { useEffect, useState } from "react";
import type { PieceKind } from "@/lib/learn/types";
import { cn } from "@/lib/utils";

const PIECE_SLUGS: Readonly<Record<PieceKind, string>> = {
	pawn: "pawn",
	knight: "knight",
	bishop: "bishop",
	rook: "rook",
	queen: "queen",
	king: "king"
};

const PIECE_ART_DIR = "/pieces/staunton";
const BLACK_ART_PREFIX = "black-";
const DARK_THEME_CLASS = "dark";

function isDarkTheme(): boolean {
	return (
		typeof document !== "undefined" && document.documentElement.classList.contains(DARK_THEME_CLASS)
	);
}

/** Tracks the applied theme from `<html class="dark">`, which the TopBar toggle mutates. */
function useIsDarkTheme(): boolean {
	const [isDark, setIsDark] = useState(isDarkTheme);

	useEffect(() => {
		if (typeof MutationObserver === "undefined" || typeof document === "undefined") return;
		const root = document.documentElement;
		const observer = new MutationObserver(() => {
			const next = isDarkTheme();
			setIsDark((current) => (current === next ? current : next));
		});
		observer.observe(root, { attributes: true, attributeFilter: ["class"] });
		return () => observer.disconnect();
	}, []);

	return isDark;
}

interface Piece3DArtProps {
	kind: PieceKind;
	className?: string;
}

/** Transparent 3D-rendered piece: light art on dark theme, dark art on light theme. */
export function Piece3DArt({ kind, className }: Piece3DArtProps) {
	const slug = PIECE_SLUGS[kind];
	const isDark = useIsDarkTheme();
	const file = isDark ? `${slug}.webp` : `${BLACK_ART_PREFIX}${slug}.webp`;

	return (
		<span
			aria-hidden
			className={cn("inline-flex shrink-0 items-center justify-center", className)}
		>
			<img
				src={`${PIECE_ART_DIR}/${file}`}
				alt=""
				aria-hidden
				draggable={false}
				decoding="async"
				className="h-full w-auto max-w-full object-contain select-none drop-shadow-[0_14px_18px_rgba(0,0,0,0.28)] dark:drop-shadow-[0_14px_18px_rgba(0,0,0,0.5)]"
			/>
		</span>
	);
}
