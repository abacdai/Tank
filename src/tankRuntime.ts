export async function startTank() {
  const { fork } = process.getBuiltinModule('node:child_process');
  const { resolve } = await import('node:path');
  const child = fork('server.ts', ['--prod'], {
    cwd: resolve(process.cwd(), 'Tank'),
    env: { PATH: process.env.PATH, PORT: '37192', TANK_PREVIEW: '1', NODE_ENV: 'production' },
    execArgv: [],
  });
  process.once('exit', () => child.kill());
  await new Promise<void>((resolve, reject) => {
    child.once('message', () => resolve());
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error(`Tank exited: ${code}`)));
  });
}
