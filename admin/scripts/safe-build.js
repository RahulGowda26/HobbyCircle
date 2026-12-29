#!/usr/bin/env node

/**
 * FORAY Control — Safe Build Runner
 * 
 * Prevents Next.js .next cache corruption by ensuring `next build` and `next dev`
 * never collide against the same build directory.
 *
 * Behavior:
 * 1. If NEXT_DIST_DIR is specified (isolated mode):
 *    Directly executes `next build` into the isolated directory. The active
 *    development server on port 3001 continues running without disruption.
 * 2. If NEXT_DIST_DIR is NOT specified (standard production build):
 *    - Checks if port 3001 has an active Next.js development server.
 *    - If running, temporarily stops it to protect .next cache integrity.
 *    - Runs `next build`.
 *    - Automatically restarts the development server on port 3001 after build completion.
 */

const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const adminDir = path.resolve(__dirname, '..');
const distDir = process.env.NEXT_DIST_DIR;

function getDevServerPids() {
  try {
    const raw = execSync('lsof -t -nP -iTCP:3001 -sTCP:LISTEN', { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (!raw) return [];
    const listenPids = raw.split('\n').map(p => parseInt(p.trim(), 10)).filter(Boolean);
    const allPids = new Set(listenPids);
    for (const pid of listenPids) {
      try {
        const ppidRaw = execSync(`ps -o ppid= -p ${pid}`, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        const ppid = parseInt(ppidRaw, 10);
        if (ppid && ppid > 1) {
          const cmd = execSync(`ps -p ${ppid} -o command=`, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
          if (cmd.includes('next') || cmd.includes('node')) {
            allPids.add(ppid);
          }
        }
      } catch {}
    }
    return Array.from(allPids);
  } catch {
    return [];
  }
}

async function main() {
  console.log('---------------------------------------------------------');
  console.log('🛡️  FORAY Control: Safe Build Runner');
  console.log('---------------------------------------------------------');

  // Case 1: Isolated build directory specified (e.g., in automated verification suites)
  if (distDir && distDir !== '.next') {
    console.log(`[SafeBuild] Isolated build mode active: output -> "${distDir}"`);
    console.log('[SafeBuild] Active development server will NOT be interrupted.');
    
    try {
      execSync('npx next build', {
        cwd: adminDir,
        stdio: 'inherit',
        env: { ...process.env, NEXT_DIST_DIR: distDir }
      });
      console.log(`[SafeBuild] ✅ Isolated build succeeded in "${distDir}".`);
      process.exit(0);
    } catch (err) {
      console.error(`[SafeBuild] ❌ Isolated build failed:`, err.message);
      process.exit(1);
    }
  }

  // Case 2: Standard build targeting default .next directory
  console.log('[SafeBuild] Standard production build targeting default ".next" directory.');
  const pids = getDevServerPids();
  const isDevRunning = pids.length > 0;

  let stoppedServer = false;

  if (isDevRunning) {
    console.log(`[SafeBuild] ⚠️  Active development server detected on port 3001 (PIDs: ${pids.join(', ')}).`);
    console.log('[SafeBuild] Stopping dev server temporarily to prevent .next cache corruption...');

    for (const pid of pids) {
      try { process.kill(pid, 'SIGTERM'); } catch {}
    }

    // Wait up to 3 seconds for graceful shutdown
    for (let i = 0; i < 6; i++) {
      execSync('sleep 0.5');
      if (getDevServerPids().length === 0) break;
    }

    const remaining = getDevServerPids();
    for (const pid of remaining) {
      try { process.kill(pid, 'SIGKILL'); } catch {}
    }

    stoppedServer = true;
    console.log('[SafeBuild] Dev server stopped cleanly.');

    // Clean .next build directory to ensure pristine build state
    try {
      execSync('rm -rf .next', { cwd: adminDir });
    } catch {}
  }

  let buildSuccess = false;
  try {
    console.log('[SafeBuild] Executing next build...');
    execSync('npx next build', {
      cwd: adminDir,
      stdio: 'inherit',
      env: process.env
    });
    buildSuccess = true;
    console.log('[SafeBuild] ✅ Production build completed successfully.');
  } catch (err) {
    console.error('[SafeBuild] ❌ Production build failed:', err.message);
  } finally {
    // If we stopped the dev server, restart it now so user session is restored
    if (stoppedServer) {
      console.log('[SafeBuild] Restoring Next.js development server on port 3001...');
      try {
        const devProcess = spawn('npm', ['run', 'dev'], {
          cwd: adminDir,
          detached: true,
          stdio: 'ignore',
          env: process.env
        });
        devProcess.unref();
        execSync('sleep 2');
        const newPids = getDevServerPids();
        if (newPids.length > 0) {
          console.log(`[SafeBuild] ✅ Development server restored on port 3001 (PID ${newPids[0]}).`);
        } else {
          console.log('[SafeBuild] Development server launched in background.');
        }
      } catch (restartErr) {
        console.error('[SafeBuild] Failed to restart dev server automatically:', restartErr.message);
      }
    }
  }

  process.exit(buildSuccess ? 0 : 1);
}

main().catch((err) => {
  console.error('[SafeBuild] Unexpected error:', err);
  process.exit(1);
});
