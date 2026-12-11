import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface RevealProps {
	children: ReactNode;
	className?: string;
	delay?: number;
}

/**
 * Fades a block in the first time it enters the viewport, leaving the block
 * revealed afterwards. The entrance is one-way because the observer measures
 * the same geometry it animates: hiding at the top edge pulls the block back
 * inside the root margin, which re-intersects it and oscillates. Falls back to
 * visible without IntersectionObserver, so the page is never blank without JS.
 */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

	useEffect(() => {
		const element = ref.current;
		if (!element || typeof IntersectionObserver === "undefined") return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (!entries[0]?.isIntersecting) return;
				setVisible(true);
				observer.disconnect();
			},
			// Threshold 0 keeps tall blocks from never reaching a ratio.
			{ threshold: 0, rootMargin: "-8% 0px -8% 0px" }
		);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	return (
		<div
			ref={ref}
			className={cn("reveal", className)}
			data-visible={visible}
			style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
		>
			{children}
		</div>
	);
}
