import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [react()],
	server: {
		port: 5180,
		proxy: { '/api': 'http://127.0.0.1:5181' }
	},
	test: {
		include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
			exclude: ['**/*.test.{ts,tsx}', 'src/test/**', 'src/shared/types.ts'],
			// Every line, branch, and function is exercised by a test; keep it that way.
			thresholds: { 100: true }
		}
	}
});
