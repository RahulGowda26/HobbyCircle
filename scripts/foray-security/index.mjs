#!/usr/bin/env node

import { runSecurityAudit } from './audit-engine.mjs';
import { runLocalRemediations } from './remediation-engine.mjs';
import { runTestSuite } from './test-runner.mjs';
import { buildAndVerifyPackage } from './package-builder.mjs';
import { loadFindings, saveFindings, recordRun, compareWithPreviousRun } from './findings-store.mjs';
import { generateMarkdownReport, displayTerminalSummary } from './reporter.mjs';

async function main() {
  const args = process.argv.slice(2);
  const modeAudit = args.includes('--audit');
  const modeTest = args.includes('--test');
  const modePackage = args.includes('--package');
  const modeReport = args.includes('--report');
  const modeAll = args.includes('--all') || (!modeAudit && !modeTest && !modePackage && !modeReport);

  console.log('Starting FORAY Security Automation Toolkit...');

  // 1. Report only mode
  if (modeReport) {
    const findings = loadFindings();
    if (Object.keys(findings).length === 0) {
      console.log('No previous audit findings found in security-output/findings.json.');
      console.log('Run `npm run foray:security:audit` or `npm run foray:security` first.');
      return;
    }
    displayTerminalSummary({
      findings,
      testResults: null,
      packageResults: null,
      reportPath: 'security-output/FORAY_AUTOMATED_SECURITY_AUDIT_REPORT.md'
    });
    return;
  }

  // 2. Test only mode
  if (modeTest) {
    console.log('Running verification tests (Unit simulations, SQL lexical checks, TypeScript compiler)...');
    const testResults = runTestSuite();
    console.log(`Unit Tests: ${testResults.unitTests.passed ? 'PASSED' : 'FAILED'}`);
    console.log(`SQL Lexical Validation: ${testResults.sqlValidation.passed ? 'PASSED' : 'FAILED'}`);
    console.log(`TypeScript Checks: ${testResults.typeScript.passed ? 'PASSED (0 errors)' : 'FAILED'}`);
    if (!testResults.overallPassed) {
      console.error('One or more test suites failed.');
      process.exit(1);
    }
    console.log('All verification checks passed successfully.');
    return;
  }

  // 3. Audit mode
  console.log('Executing automated security audit across 17 control categories...');
  let findings = runSecurityAudit();
  const comparison = compareWithPreviousRun(findings);

  if (modeAudit) {
    saveFindings(findings);
    recordRun({
      timestamp: new Date().toISOString(),
      findingsSummary: findings,
      comparison
    });
    const reportPath = generateMarkdownReport({
      findings,
      remediationResults: [],
      testResults: null,
      packageResults: null,
      comparison
    });
    displayTerminalSummary({
      findings,
      testResults: null,
      packageResults: null,
      reportPath
    });
    return;
  }

  // 4. Full workflow (or packaging mode)
  console.log('Evaluating safe local remediations...');
  const { findings: updatedFindings, remediationResults } = await runLocalRemediations(findings);
  findings = updatedFindings;
  saveFindings(findings);

  console.log('Executing full test verification suite...');
  const testResults = runTestSuite();
  if (!testResults.overallPassed) {
    console.warn('Warning: One or more test checks encountered failures during execution.');
  }

  console.log('Building and self-verifying final review package...');
  let packageResults = null;
  try {
    packageResults = buildAndVerifyPackage(findings, testResults);
    console.log(`Package built: ${packageResults.zipPath} (${packageResults.zipSize} bytes)`);
    console.log(`Package byte-for-byte verification: ${packageResults.allMatched ? 'PASSED' : 'FAILED'}`);
  } catch (err) {
    console.error(`Packaging failed: ${err.message}`);
    process.exit(1);
  }

  recordRun({
    timestamp: new Date().toISOString(),
    findingsSummary: findings,
    testResults: {
      unitPassed: testResults.unitTests.passed,
      sqlPassed: testResults.sqlValidation.passed,
      tsPassed: testResults.typeScript.passed
    },
    packageResults: {
      zipPath: packageResults.zipPath,
      zipSha256: packageResults.zipSha256,
      allMatched: packageResults.allMatched
    },
    comparison
  });

  const reportPath = generateMarkdownReport({
    findings,
    remediationResults,
    testResults,
    packageResults,
    comparison
  });

  displayTerminalSummary({
    findings,
    testResults,
    packageResults,
    reportPath
  });

  if (!packageResults.allMatched) {
    console.error('CRITICAL: Package self-verification failed (extracted files do not match source).');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal error executing security toolkit:', err);
  process.exit(1);
});
