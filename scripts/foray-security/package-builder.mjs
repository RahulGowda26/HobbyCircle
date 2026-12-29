import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import os from 'node:os';
import {
  REPO_ROOT,
  OUTPUT_DIR,
  CANONICAL_FILES,
  PACKAGE_ZIP_NAME,
  PACKAGE_ZIP_NAME_V3,
  PACKAGE_DIR_NAME
} from './config.mjs';

function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function buildAndVerifyPackage(findings, testResults) {
  const packageDir = path.join(OUTPUT_DIR, PACKAGE_DIR_NAME);
  const zipPath = path.join(OUTPUT_DIR, PACKAGE_ZIP_NAME);

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Clean previous package directory
  if (fs.existsSync(packageDir)) {
    fs.rmSync(packageDir, { recursive: true, force: true });
  }
  fs.mkdirSync(packageDir, { recursive: true });
  fs.mkdirSync(path.join(packageDir, 'scripts'), { recursive: true });

  const filesToCopy = [
    CANONICAL_FILES.STAGE_01,
    CANONICAL_FILES.STAGE_02,
    CANONICAL_FILES.STAGE_03,
    CANONICAL_FILES.STAGE_04,
    CANONICAL_FILES.VERIFICATION,
    CANONICAL_FILES.ROLLBACK,
    CANONICAL_FILES.DEPLOYMENT_ORDER,
    CANONICAL_FILES.READINESS_REVIEW,
    CANONICAL_FILES.REPORT_V2,
    CANONICAL_FILES.REPORT_V3,
    CANONICAL_FILES.PACKAGE_INDEX,
    'PACKAGE_INDEX.md',
    CANONICAL_FILES.TEST_SCRIPT,
    CANONICAL_FILES.VALIDATE_SCRIPT
  ];

  const manifest = [];

  for (const relPath of filesToCopy) {
    const src = path.join(REPO_ROOT, relPath);
    if (!fs.existsSync(src)) {
      throw new Error(`Canonical source file missing: ${src}`);
    }

    const dst = path.join(packageDir, relPath);
    const dstDir = path.dirname(dst);
    if (!fs.existsSync(dstDir)) {
      fs.mkdirSync(dstDir, { recursive: true });
    }

    fs.copyFileSync(src, dst);
    const content = fs.readFileSync(src);
    const hash = computeSha256(content);
    const lines = content.toString('utf-8').split('\n').length;

    manifest.push({
      path: relPath,
      size: content.length,
      lines,
      sha256: hash
    });
  }

  // Generate SHA-256 manifest file inside package
  const manifestContent = manifest.map(m => `${m.sha256}  ${m.path}`).join('\n') + '\n';
  fs.writeFileSync(path.join(packageDir, 'CHECKSUMS.sha256'), manifestContent, 'utf-8');

  // Generate ZIP archive
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  execSync(`cd "${OUTPUT_DIR}" && zip -r "${PACKAGE_ZIP_NAME}" "${PACKAGE_DIR_NAME}"`, {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  // Mirror to V3 archive name and root directory
  const zipPathV3 = path.join(OUTPUT_DIR, PACKAGE_ZIP_NAME_V3);
  fs.copyFileSync(zipPath, zipPathV3);
  fs.copyFileSync(zipPath, path.join(REPO_ROOT, PACKAGE_ZIP_NAME));
  fs.copyFileSync(zipPath, path.join(REPO_ROOT, PACKAGE_ZIP_NAME_V3));

  const zipBuffer = fs.readFileSync(zipPath);
  const zipSha256 = computeSha256(zipBuffer);

  // --------------------------------------------------------------------------
  // SELF-VERIFICATION: Extract into temp directory and compare byte-for-byte
  // --------------------------------------------------------------------------
  const tempExtractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'foray-pkg-verify-'));
  try {
    execSync(`unzip -q "${zipPath}" -d "${tempExtractDir}"`, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const verificationResults = [];
    let allMatched = true;

    for (const item of manifest) {
      const extractedPath = path.join(tempExtractDir, PACKAGE_DIR_NAME, item.path);
      if (!fs.existsSync(extractedPath)) {
        allMatched = false;
        verificationResults.push({
          file: item.path,
          matched: false,
          error: 'File missing in extracted zip archive'
        });
        continue;
      }

      const extractedContent = fs.readFileSync(extractedPath);
      const extractedHash = computeSha256(extractedContent);
      const isByteEqual = extractedHash === item.sha256;

      if (!isByteEqual) {
        allMatched = false;
      }

      verificationResults.push({
        file: item.path,
        size: item.size,
        expectedSha: item.sha256,
        extractedSha: extractedHash,
        matched: isByteEqual
      });
    }

    // Verify zip integrity via unzip -t
    const zipTestOutput = execSync(`unzip -t "${zipPath}"`, { encoding: 'utf-8' });
    const zipTestPassed = zipTestOutput.includes('No errors detected');

    return {
      packageDir,
      zipPath,
      zipSize: zipBuffer.length,
      zipSha256,
      zipTestPassed,
      manifest,
      verificationResults,
      allMatched: allMatched && zipTestPassed
    };
  } finally {
    fs.rmSync(tempExtractDir, { recursive: true, force: true });
  }
}
