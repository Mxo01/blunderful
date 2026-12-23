export type EcoVolume = "A" | "B" | "C" | "D" | "E";

export type OpeningSide = "white" | "black";

export interface Opening {
	id: string;
	eco: string;
	name: string;
	pgn: string;
	uci: string;
	epd: string;
}

export interface OpeningsDataset {
	version: number;
	source: string;
	license: string;
	openings: readonly Opening[];
}
