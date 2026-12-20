import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react()],
	server: {
		port: 3000,
		proxy: {
			"/api": {
				target: "http://localhost:5000",
				changeOrigin: true,
			},
			"/socket.io": {
				target: "http://localhost:5000",
				changeOrigin: true,
				ws: true,
			},
		},
	},
	build: {
		rolldownOptions: {
			output: {
				codeSplitting: {
					groups: [
						{
							name: "showroom-engine",
							test: /node_modules[\\/](?:three|@react-three|three-stdlib|maath|camera-controls)[\\/]/,
							maxSize: 300000,
							priority: 20,
						},
					],
				},
			},
		},
	},
});
