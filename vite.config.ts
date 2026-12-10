import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	server: { port: 5173 },
	preview: { port: 5173 },
	resolve: {
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
	},
	build: {
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes("node_modules/recharts") || id.includes("node_modules/d3-")) {
						return "charts";
					}
					return undefined;
				}
			}
		}
	}
});
