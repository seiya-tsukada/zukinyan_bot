// .venv を作って Python の依存を入れる
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pythonBin } from './python.mjs';

const sys = process.platform === 'win32' ? 'python' : 'python3';
if (!existsSync('.venv')) {
  console.log('[setup] .venv を作成します');
  execFileSync(sys, ['-m', 'venv', '.venv'], { stdio: 'inherit' });
}
const py = pythonBin();
execFileSync(py, ['-m', 'pip', 'install', '-U', 'pip'], { stdio: 'inherit' });
execFileSync(py, ['-m', 'pip', 'install', '-r', 'requirements-dev.txt'], { stdio: 'inherit' });
console.log('\n[setup] 完了。"npm run dev" で起動できます。');
