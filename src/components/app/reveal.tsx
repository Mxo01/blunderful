import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface RevealProps {
	children: ReactNode;
	className?: string;
	delay?: number;
}

/**
 * Fades a block in when it enters the viewport and back out when it leaves, so
 * scrolling up replays the animation. Falls back to visible without
 * IntersectionObserver, so the page is never blank without JS.
 */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

	useEffect(() => {
		const element = ref.current;
		if (!element || typeof IntersectionObserver === "undefined") return;

		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (entry) setVisible(entry.isIntersecting);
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
