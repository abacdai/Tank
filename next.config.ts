import type { NextConfig } from 'next';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { PHASE_PRODUCTION_BUILD, PHASE_DEVELOPMENT_SERVER } from 'next/constants';

// The outer preview uses Next, but the game remains a standalone Vite project.
export default function config(phase: string): NextConfig {
  if ([PHASE_PRODUCTION_BUILD, PHASE_DEVELOPMENT_SERVER].includes(phase)) {
    const options = { cwd: 'Tank', stdio: 'inherit' as const };
    if (!existsSync('Tank/node_modules/.bin/vite')) {
      execFileSync('npm', ['install', '--no-package-lock', '--legacy-peer-deps', '--include=dev'], options);
    }
    execFileSync('npm', ['run', 'build'], options);
  }
  return {
    async rewrites() {
      return {
        beforeFiles: ['/', '/assets/:path*', '/ws', '/p2p', '/api/network-info', '/api/rooms'].map(
          (source) => ({
            source,
            destination: `http://127.0.0.1:37192${source}`,
          }),
        ),
      };
    },
  };
}
