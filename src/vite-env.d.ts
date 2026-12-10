/// <reference types="vite/client" />

interface ImportMetaEnv {
	/** Base path of the chess.com proxy. Defaults to `/chesscom` (Vite dev proxy). */
	readonly VITE_CHESSCOM_BASE?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
