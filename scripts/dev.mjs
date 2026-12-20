// Runs the API (with --watch) and the Vite dev server together.
import { spawn } from 'node:child_process';

const run = (script) =>
	spawn('npm', ['run', script], { stdio: 'inherit', shell: process.platform === 'win32' });
const children = [run('dev:server'), run('dev:web')];
const stop = () => children.forEach((c) => c.kill('SIGTERM'));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach((c) => c.on('exit', (code) => code && stop()));
