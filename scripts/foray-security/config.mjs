import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '../..');
export const OUTPUT_DIR = path.resolve(REPO_ROOT, 'security-output');

export const PRODUCTION_PROJECT_REF = 'cbhwklzzitphvmfykvea';
export const FORBIDDEN_STAGING_REF = 'txqvyqclvuwbyqgzfppa';

export const SEVERITIES = {
  CRITICAL: 'CRITICAL',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
  INFO: 'INFO'
};

export const STATUSES = {
  PASS: 'PASS',
  FAIL: 'FAIL',
  BLOCKED: 'BLOCKED',
  NOT_TESTED: 'NOT TESTED'
};

export const CANONICAL_FILES = {
  STAGE_01: 'FORAY_REMEDIATION_STAGE_01_PROFILE_PRIVACY.sql',
  STAGE_02: 'FORAY_REMEDIATION_STAGE_02_SOCIAL_POLICIES.sql',
  STAGE_03: 'FORAY_REMEDIATION_STAGE_03_RPC_AUTHORIZATION.sql',
  STAGE_04: 'FORAY_REMEDIATION_STAGE_04_PAYMENT_INTEGRITY.sql',
  VERIFICATION: 'FORAY_REMEDIATION_VERIFICATION.sql',
  ROLLBACK: 'FORAY_REMEDIATION_ROLLBACK.md',
  DEPLOYMENT_ORDER: 'FORAY_REMEDIATION_DEPLOYMENT_ORDER.md',
  READINESS_REVIEW: 'FORAY_FINAL_DEPLOYMENT_READINESS_REVIEW.md',
  REPORT_V2: 'FORAY_FINAL_SECURITY_REMEDIATION_REPORT_V2.md',
  REPORT_V3: 'FORAY_FINAL_SECURITY_REMEDIATION_REPORT_V3.md',
  TEST_SCRIPT: 'scripts/test-critical-security-remediation.mjs',
  VALIDATE_SCRIPT: 'scripts/validate-postgresql-sql.mjs',
  PACKAGE_INDEX: 'FORAY_PACKAGE_INDEX.md'
};

export const PACKAGE_ZIP_NAME = 'FORAY_FINAL_SECURITY_REVIEW_PACKAGE.zip';
export const PACKAGE_ZIP_NAME_V3 = 'FORAY_FINAL_SECURITY_REVIEW_PACKAGE_V3.zip';
export const PACKAGE_DIR_NAME = 'FORAY_FINAL_SECURITY_REVIEW_PACKAGE';
