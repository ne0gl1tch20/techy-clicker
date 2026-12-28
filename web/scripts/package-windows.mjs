import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

if (process.platform !== 'win32') {
  console.error('Windows installer packaging must run on Windows.');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const appExe = resolve(root, 'src-tauri/target/release/techy-clicker.exe');
const debugExe = resolve(root, 'src-tauri/target/release/techy-clicker-debug.exe');
const installerScript = resolve(root, 'desktop/techy-clicker.iss');
const outputDir = resolve(root, 'dist-windows');
const candidates = [
  process.env.ISCC,
  'C:/Program Files (x86)/Inno Setup 6/ISCC.exe',
  'C:/Program Files/Inno Setup 6/ISCC.exe'
].filter(Boolean);
const compiler = candidates.find(path => existsSync(path));

if (!existsSync(appExe)) {
  console.error('Tauri executable not found. Run npm run build:windows first.');
  process.exit(1);
}
if (!compiler) {
  console.error('Inno Setup 6 was not found. Install it or set the ISCC environment variable.');
  process.exit(1);
}

if (existsSync(debugExe)) rmSync(debugExe);
renameSync(appExe, debugExe);
mkdirSync(outputDir, { recursive: true });
const result = spawnSync(compiler, [installerScript], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const installer = resolve(outputDir, 'Techy Clicker Debug Setup.exe');
if (!existsSync(installer)) {
  console.error('Inno Setup exited without creating the expected installer.');
  process.exit(1);
}
console.log(`Windows installer created: ${installer}`);
