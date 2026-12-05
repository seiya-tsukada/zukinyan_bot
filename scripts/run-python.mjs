import { spawn } from 'node:child_process';
import { pythonBin } from './python.mjs';

const child = spawn(pythonBin(), process.argv.slice(2), { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
