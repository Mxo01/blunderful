import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	ComposedChart,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis
} from "recharts";
import { ChartFrame, ChartTooltip } from "@/components/app/chart-primitives";
import { axisProps, gridProps } from "@/components/app/chart-config";
import type {
	AccuracyPoint,
	ComparisonPoint,
	OpeningRow,
	RatingPoint,
	ScoreBucket
} from "@/lib/chesscom/stats";
import { formatDayMonth, formatMonthYear, formatPercent } from "@/lib/format";

const percent = (value: number) => formatPercent(value, 0);
const shortDate = (value: number) => formatDayMonth(value);

/** Recharts hands ticks back as floats like 25.299999999999997, too wide for the axis. */
const axisNumber = (value: number) => String(Math.round(value * 10) / 10);

/** Without the year, a window that crosses new year reads backwards. */
function dateTicks(points: { at: number }[]) {
	const first = points[0]?.at;
	const last = points.at(-1)?.at;
	const crossesYear =
		first !== undefined &&
		last !== undefined &&
		new Date(first).getFullYear() !== new Date(last).getFullYear();
	return crossesYear ? (value: number) => formatMonthYear(value) : shortDate;
}

function scoreColor(score: number) {
	if (score >= 60) return "var(--chart-2)";
	if (score >= 45) return "var(--chart-3)";
	return "var(--chart-1)";
}

const performanceFormats = {
	games: (value: number) => String(Math.round(value)),
	score: (value: number) => `${Math.round(value)}%`
};

export function RatingChart({ data, fill }: { data: RatingPoint[]; fill?: boolean }) {
	const ticks = dateTicks(data);

	return (
		<ChartFrame className={fill ? "h-full min-h-[210px]" : undefined}>
			<ResponsiveContainer
				width="100%"
				height="100%"
			>
				<LineChart
					data={data}
					margin={{ top: 6, right: 4, bottom: 0, left: 0 }}
				>
					<CartesianGrid {...gridProps} />
					<XAxis
						{...axisProps}
						dataKey="at"
						tickFormatter={ticks}
						minTickGap={28}
					/>
					<YAxis
						{...axisProps}
						domain={["dataMin - 40", "dataMax + 40"]}
						width={44}
					/>
					<Tooltip
						cursor={{ stroke: "var(--chart-grid)", strokeWidth: 1 }}
						content={
							<ChartTooltip
								format={(value) => String(Math.round(value))}
								heading={(value) => formatDayMonth(Number(value))}
							/>
						}
					/>
					<Line
						type="monotone"
						dataKey="average"
						name="Average of 10 games"
						stroke="var(--chart-1)"
						strokeDasharray="4 4"
						dot={false}
						strokeWidth={1.5}
						isAnimationActive={false}
					/>
					<Line
						type="monotone"
						dataKey="rating"
						name="Rating"
						stroke="var(--chart-2)"
						dot={false}
						strokeWidth={2}
						isAnimationActive={false}
					/>
				</LineChart>
			</ResponsiveContainer>
		</ChartFrame>
	);
}

export function OpeningChart({ rows }: { rows: OpeningRow[] }) {
	return (
		<ChartFrame className="h-[260px]">
			<ResponsiveContainer
				width="100%"
				height="100%"
			>
				<BarChart
					data={rows}
					layout="vertical"
					margin={{ top: 0, right: 12, bottom: 0, left: 4 }}
				>
					<CartesianGrid
						{...gridProps}
						vertical
						horizontal={false}
					/>
					<XAxis
						{...axisProps}
						type="number"
						domain={[0, 100]}
						tickFormatter={(value) => `${value}%`}
					/>
					<YAxis
						{...axisProps}
						type="category"
						dataKey="name"
						width={112}
						tick={{ fontSize: 10 }}
					/>
					<Tooltip
						cursor={{ fill: "var(--foreground)", fillOpacity: 0.06, stroke: "none" }}
						content={
							<ChartTooltip
								format={percent}
								heading={(label) => label}
							/>
						}
					/>
					<Bar
						dataKey="score"
						name="Score rate"
						radius={[0, 4, 4, 0]}
						barSize={11}
						isAnimationActive={false}
					>
						{rows.map((row) => (
							<Cell
								key={row.name}
								fill={scoreColor(row.score)}
							/>
						))}
					</Bar>
				</BarChart>
			</ResponsiveContainer>
		</ChartFrame>
	);
}

/**
 * Volume and performance on one pair of axes: bars are how many games you
 * played, the line is what you scored. This is the "when do I play, and when
 * does it pay" chart, used for weekdays, hours and thinking time.
 */
export function PerformanceChart({
	buckets,
	hideEvery = 0
}: {
	buckets: ScoreBucket[];
	hideEvery?: number;
}) {
	return (
		<ChartFrame className="h-[230px]">
			<ResponsiveContainer
				width="100%"
				height="100%"
			>
				<ComposedChart
					data={buckets}
					margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
				>
					<CartesianGrid {...gridProps} />
					<XAxis
						{...axisProps}
						dataKey="label"
						interval={hideEvery}
					/>
					<YAxis
						{...axisProps}
						yAxisId="games"
						width={30}
						allowDecimals={false}
						tickFormatter={(value: number) => String(value)}
					/>
					<YAxis
						{...axisProps}
						yAxisId="score"
						orientation="right"
						domain={[0, 100]}
						width={40}
						tickFormatter={(value) => `${value}%`}
					/>
					<Tooltip
						cursor={{ fill: "var(--foreground)", fillOpacity: 0.06, stroke: "none" }}
						content={
							<ChartTooltip
								formats={performanceFormats}
								heading={(label) => label}
							/>
						}
					/>
					<Bar
						yAxisId="games"
						dataKey="games"
						name="Games"
						fill="var(--chart-4)"
						fillOpacity={0.35}
						radius={[3, 3, 0, 0]}
						barSize={18}
						isAnimationActive={false}
					/>
					<Line
						yAxisId="score"
						type="monotone"
						dataKey="score"
						name="Score"
						stroke="var(--chart-2)"
						strokeWidth={2}
						dot={{ r: 2, strokeWidth: 0, fill: "var(--chart-2)" }}
						isAnimationActive={false}
					/>
				</ComposedChart>
			</ResponsiveContainer>
		</ChartFrame>
	);
}

export function AccuracyChart({ points }: { points: AccuracyPoint[] }) {
	const ticks = dateTicks(points);

	return (
		<ChartFrame>
			<ResponsiveContainer
				width="100%"
				height="100%"
			>
				<LineChart
					data={points}
					margin={{ top: 6, right: 4, bottom: 0, left: 0 }}
				>
					<CartesianGrid {...gridProps} />
					<XAxis
						{...axisProps}
						dataKey="at"
						tickFormatter={ticks}
						minTickGap={28}
					/>
					<YAxis
						{...axisProps}
						domain={["dataMin - 8", "dataMax + 8"]}
						width={40}
						tickFormatter={axisNumber}
					/>
					<Tooltip
						cursor={{ stroke: "var(--chart-grid)", strokeWidth: 1 }}
						content={
							<ChartTooltip
								format={(value) => `${value.toFixed(1)}%`}
								heading={(value) => formatDayMonth(Number(value))}
							/>
						}
					/>
					<Line
						type="monotone"
						dataKey="accuracy"
						name="Accuracy"
						stroke="var(--chart-4)"
						dot={false}
						strokeWidth={2}
						isAnimationActive={false}
					/>
				</LineChart>
			</ResponsiveContainer>
		</ChartFrame>
	);
}

/** Two players on the same axis: one monthly average each. */
export function CompareChart({
	points,
	mineLabel,
	theirsLabel,
	format
}: {
	points: ComparisonPoint[];
	mineLabel: string;
	theirsLabel: string;
	format?: (value: number) => string;
}) {
	const ticks = (value: number) => formatMonthYear(value);
	const value = (input: number) => (format ? format(input) : String(Math.round(input)));

	return (
		<ChartFrame>
			<ResponsiveContainer
				width="100%"
				height="100%"
			>
				<LineChart
					data={points}
					margin={{ top: 6, right: 4, bottom: 0, left: 0 }}
				>
					<CartesianGrid {...gridProps} />
					<XAxis
						{...axisProps}
						dataKey="at"
						tickFormatter={ticks}
						minTickGap={24}
					/>
					<YAxis
						{...axisProps}
						domain={["dataMin - 30", "dataMax + 30"]}
						width={44}
						tickFormatter={axisNumber}
					/>
					<Tooltip
						cursor={{ stroke: "var(--chart-grid)", strokeWidth: 1 }}
						content={
							<ChartTooltip
								format={value}
								heading={(label) => formatMonthYear(Number(label))}
							/>
						}
					/>
					<Line
						type="monotone"
						dataKey="mine"
						name={mineLabel}
						stroke="var(--chart-2)"
						dot={false}
						strokeWidth={2}
						connectNulls
						isAnimationActive={false}
					/>
					<Line
						type="monotone"
						dataKey="theirs"
						name={theirsLabel}
						stroke="var(--chart-1)"
						dot={false}
						strokeWidth={2}
						connectNulls
						isAnimationActive={false}
					/>
				</LineChart>
			</ResponsiveContainer>
		</ChartFrame>
	);
}
