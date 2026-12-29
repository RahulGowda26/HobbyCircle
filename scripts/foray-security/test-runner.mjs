import { execSync } from 'node:child_process';
import { REPO_ROOT } from './config.mjs';

export function runTestSuite() {
  const results = {
    unitTests: { passed: false, durationMs: 0, output: '', error: null },
    sqlValidation: { passed: false, output: '', error: null, parserType: 'Static Lexical & Block-Nesting Validator (JavaScript)' },
    typeScript: { passed: false, errors: 0, output: '', error: null },
    overallPassed: false
  };

  const startTime = Date.now();

  // 1. Run unit test suite
  try {
    const unitOut = execSync('node --test scripts/test-critical-security-remediation.mjs', {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    results.unitTests.passed = true;
    results.unitTests.output = unitOut;
  } catch (err) {
    results.unitTests.passed = false;
    results.unitTests.output = err.stdout || '';
    results.unitTests.error = err.stderr || err.message;
  }

  // 2. Run custom SQL lexical/block validation
  try {
    const sqlOut = execSync('node scripts/validate-postgresql-sql.mjs', {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    results.sqlValidation.passed = true;
    results.sqlValidation.output = sqlOut;
  } catch (err) {
    results.sqlValidation.passed = false;
    results.sqlValidation.output = err.stdout || '';
    results.sqlValidation.error = err.stderr || err.message;
  }

  // 3. Run TypeScript compiler check
  try {
    const tsOut = execSync('npx tsc --noEmit --skipLibCheck', {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    results.typeScript.passed = true;
    results.typeScript.errors = 0;
    results.typeScript.output = tsOut || '0 errors detected';
  } catch (err) {
    results.typeScript.passed = false;
    results.typeScript.output = err.stdout || '';
    results.typeScript.error = err.stderr || err.message;
  }

  results.durationMs = Date.now() - startTime;
  results.overallPassed = results.unitTests.passed && results.sqlValidation.passed && results.typeScript.passed;

  return results;
}
