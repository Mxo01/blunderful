export const axisProps = {
	stroke: "var(--chart-text)",
	fontSize: 10,
	tickLine: false,
	axisLine: false
} as const;

export const gridProps = {
	stroke: "var(--chart-grid)",
	strokeDasharray: "3 3",
	vertical: false
} as const;
