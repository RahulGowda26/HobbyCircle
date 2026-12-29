import fs from 'node:fs';
import path from 'node:path';
import { OUTPUT_DIR } from './config.mjs';

const FINDINGS_FILE = path.join(OUTPUT_DIR, 'findings.json');
const HISTORY_FILE = path.join(OUTPUT_DIR, 'audit-history.json');

export function ensureOutputDir() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
}

export function loadFindings() {
  ensureOutputDir();
  if (fs.existsSync(FINDINGS_FILE)) {
    try {
      const data = fs.readFileSync(FINDINGS_FILE, 'utf-8');
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return {};
}

export function saveFindings(findings) {
  ensureOutputDir();
  fs.writeFileSync(FINDINGS_FILE, JSON.stringify(findings, null, 2), 'utf-8');
}

export function loadHistory() {
  ensureOutputDir();
  if (fs.existsSync(HISTORY_FILE)) {
    try {
      const data = fs.readFileSync(HISTORY_FILE, 'utf-8');
      return JSON.parse(data);
    } catch {
      return [];
    }
  }
  return [];
}

export function recordRun(runSummary) {
  ensureOutputDir();
  const history = loadHistory();
  history.push(runSummary);
  // Keep last 50 runs
  if (history.length > 50) {
    history.splice(0, history.length - 50);
  }
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf-8');
}

export function compareWithPreviousRun(currentFindings) {
  const history = loadHistory();
  if (history.length === 0) {
    return {
      isFirstRun: true,
      newFindings: Object.keys(currentFindings),
      resolvedFindings: [],
      statusChanges: []
    };
  }

  const lastRun = history[history.length - 1];
  const prevFindings = lastRun.findingsSummary || {};

  const newFindings = [];
  const resolvedFindings = [];
  const statusChanges = [];

  for (const [id, f] of Object.entries(currentFindings)) {
    if (!prevFindings[id]) {
      newFindings.push(id);
    } else if (prevFindings[id].status !== f.status) {
      statusChanges.push({
        id,
        from: prevFindings[id].status,
        to: f.status
      });
    }
  }

  for (const id of Object.keys(prevFindings)) {
    if (!currentFindings[id]) {
      resolvedFindings.push(id);
    }
  }

  return {
    isFirstRun: false,
    previousTimestamp: lastRun.timestamp,
    newFindings,
    resolvedFindings,
    statusChanges
  };
}
