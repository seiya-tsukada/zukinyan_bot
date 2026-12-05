// .venv があればその Python を、無ければ python3 / python を使う
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function pythonBin() {
  const root = process.cwd();
  const candidates = process.platform === 'win32'
    ? [join(root, '.venv', 'Scripts', 'python.exe')]
    : [join(root, '.venv', 'bin', 'python')];
  for (const c of candidates) if (existsSync(c)) return c;
  return process.platform === 'win32' ? 'python' : 'python3';
}
