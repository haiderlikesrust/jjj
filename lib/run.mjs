import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
const CHROME = [process.env.HYPERFRAMES_BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
// Secrets never reach the render process: it only gets what it needs to start.
const KEEP = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'windir', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'ProgramFiles', 'COMSPEC', 'PATHEXT', 'NUMBER_OF_PROCESSORS'];
const env = () => ({ ...Object.fromEntries(KEEP.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_RENDER_DETACHED: '1', ...(CHROME ? { HYPERFRAMES_BROWSER_PATH: CHROME } : {}) });
export function run(cmd, args, onLine = () => {}, ms = 600000) {
  return new Promise((ok, no) => {
    const p = spawn(cmd, args, { env: env(), windowsHide: true }); let tail = '';
    const t = setTimeout(() => { p.kill(); no(new Error('Took too long')); }, ms);
    const on = (b) => { const s = b.toString(); tail = (tail + s).slice(-3000); s.split(/[\r\n]+/).forEach((l) => l && onLine(l)); };
    p.stdout.on('data', on); p.stderr.on('data', on); p.on('error', (e) => { clearTimeout(t); no(e); });
    p.on('close', (c) => { clearTimeout(t); c === 0 ? ok(tail) : no(new Error(tail.trim().split('\n').slice(-6).join('\n') || `Stopped with code ${c}`)); });
  });
}
