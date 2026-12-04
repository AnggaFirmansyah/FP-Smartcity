import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

export async function freePort() {
  if (process.env.QA_PORT) return Number(process.env.QA_PORT);
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

export async function startPreview() {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const viteEntry = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [viteEntry, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'pipe' });
  let closed = false;
  const signal = () => { void stop().finally(() => process.exit(130)); };
  const stop = async () => {
    if (closed) return;
    process.removeListener('SIGINT', signal);
    closed = true;
    if (process.platform === 'win32' && child.pid) {
      await new Promise((resolve) => {
        const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        killer.once('exit', resolve); killer.once('error', resolve);
      });
    } else if (child.pid) {
      child.kill('SIGTERM');
    }
  };
  process.once('SIGINT', signal);
  const deadline = Date.now() + 30_000;
  try {
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error(`Preview exited with code ${child.exitCode}`);
      try { const response = await fetch(url); if (response.ok) { console.log(`Preview: ${url}`); return { child, url, stop }; } } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error('Preview server did not respond within 30000ms');
  } catch (error) { await stop(); throw error; }

}
