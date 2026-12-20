import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [react()],
	server: {
		port: 5180,
		proxy: { '/api': 'http://127.0.0.1:5181' }
	},
	test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] }
});
