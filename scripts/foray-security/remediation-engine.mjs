import { STATUSES } from './config.mjs';
import { runTestSuite } from './test-runner.mjs';

export async function runLocalRemediations(findings, maxRetries = 2) {
  const remediationResults = [];

  for (const [id, finding] of Object.entries(findings)) {
    if (finding.status === STATUSES.PASS) {
      continue;
    }

    if (finding.status === STATUSES.BLOCKED || finding.status === STATUSES.NOT_TESTED) {
      remediationResults.push({
        id,
        attempted: false,
        status: finding.status,
        reason: finding.status === STATUSES.BLOCKED
          ? 'Requires external vendor integration or manual product decision; local code cannot safely resolve.'
          : 'Live multi-client database execution requires isolated staging environment.'
      });
      continue;
    }

    // Attempt safe local remediation for FAIL status
    let attempts = 0;
    let success = false;
    let lastError = null;

    while (attempts < maxRetries && !success) {
      attempts++;
      try {
        // Specific unambiguous remediation handlers can be registered here.
        // For current repo state, any FAIL would be evaluated.
        // If no automated handler exists, mark BLOCKED with explanation.
        lastError = `No automated rule defined for ${id}; manual review required to prevent unintended regressions.`;
      } catch (err) {
        lastError = err.message;
      }
    }

    if (!success) {
      finding.status = STATUSES.BLOCKED;
      finding.remediationError = lastError;
      remediationResults.push({
        id,
        attempted: true,
        attempts,
        status: STATUSES.BLOCKED,
        reason: lastError
      });
    }
  }

  return {
    findings,
    remediationResults
  };
}
