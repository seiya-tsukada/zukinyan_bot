// ローカル用: FastAPI を uvicorn で起動する（Vite が /api をここへ転送する）
import { spawn } from 'node:child_process';
import { pythonBin } from './python.mjs';

const port = process.env.API_PORT || '8000';
const py = pythonBin();
const child = spawn(py, ['-m', 'uvicorn', 'api.index:app', '--reload', '--reload-dir', 'api', '--port', port], {
  stdio: 'inherit',
  // ローカル実行の目印。api/_zukinyan/debug.py がこれを見てデバッグ出力を有効にする（Vercel では付かない）
  env: { ...process.env, ZUKINYAN_LOCAL: '1', PYTHONUNBUFFERED: '1' },
});
child.on('error', (e) => {
  console.error(`\n[api] Python を起動できませんでした (${py}): ${e.message}\n先に "npm run setup" を実行してください。`);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));
