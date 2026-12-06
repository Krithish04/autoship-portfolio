#!/usr/bin/env node
/**
 * Generates dashboard/status.json from CI/CD artifacts and previous GitHub Pages history.
 * Uses only Node.js built-ins so no extra dependencies are needed in CI.
 */
import fs from "node:fs";
import path from "node:path";

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function parseTrivyCounts(files) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const file of files) {
    const report = readJsonSafe(file);
    if (!report || !Array.isArray(report.Results)) continue;
    for (const res of report.Results) {
      if (!Array.isArray(res.Vulnerabilities)) continue;
      for (const v of res.Vulnerabilities) {
        const sev = String(v.Severity || "").toLowerCase();
        if (sev in counts) counts[sev] += 1;
      }
    }
  }
  return counts;
}

function parseTests(coverageFile, resultsFile) {
  const cov = readJsonSafe(coverageFile);
  const res = readJsonSafe(resultsFile);
  return {
    passed: typeof res?.numPassedTests === "number" ? res.numPassedTests : null,
    failed: typeof res?.numFailedTests === "number" ? res.numFailedTests : null,
    coveragePct:
      typeof cov?.total?.lines?.pct === "number"
        ? Math.round(cov.total.lines.pct * 10) / 10
        : null,
  };
}

function parseLighthouse(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return null;
    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.startsWith("lhr-") && f.endsWith(".json"));
    if (files.length === 0) return null;
    const lhr = readJsonSafe(path.join(dirPath, files[0]));
    if (!lhr?.categories) return null;
    const score = (id) =>
      typeof lhr.categories[id]?.score === "number"
        ? Math.round(lhr.categories[id].score * 100) / 100
        : null;
    return {
      performance: score("performance"),
      accessibility: score("accessibility"),
      bestPractices: score("best-practices"),
      seo: score("seo"),
    };
  } catch {
    return null;
  }
}

async function fetchPreviousHistory(url) {
  if (!url) return [];
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.history) ? data.history : [];
  } catch {
    return [];
  }
}

async function main() {
  const artifactsDir = process.env.ARTIFACTS_DIR || "artifacts";
  const outputPath = process.env.STATUS_OUTPUT || "dashboard/status.json";

  const sha = (process.env.COMMIT_SHA || "local").slice(0, 7);
  const now = new Date().toISOString();
  const overallResult = process.env.RUN_RESULT || "unknown";
  const rolledBack = process.env.ROLLED_BACK === "true";

  const stages = [
    { name: "lint", result: process.env.STAGE_LINT || "skipped" },
    { name: "test", result: process.env.STAGE_TEST || "skipped" },
    { name: "lighthouse", result: process.env.STAGE_LIGHTHOUSE || "skipped" },
    { name: "security_and_build", result: process.env.STAGE_BUILD || "skipped" },
    { name: "infra", result: process.env.STAGE_INFRA || "skipped" },
    { name: "deploy", result: process.env.STAGE_DEPLOY || "skipped" },
  ];

  const security = parseTrivyCounts([
    path.join(artifactsDir, "trivy-reports", "trivy-fs.json"),
    path.join(artifactsDir, "trivy-reports", "trivy-image.json"),
  ]);

  const tests = parseTests(
    path.join(artifactsDir, "test-coverage", "coverage-summary.json"),
    path.join(artifactsDir, "test-coverage", "test-results.json"),
  );

  const lighthouse = parseLighthouse(path.join(artifactsDir, "lighthouse-report"));

  const previousHistory = await fetchPreviousHistory(process.env.PREVIOUS_STATUS_URL);
  const entry = {
    sha,
    result: overallResult,
    rolledBack,
    at: now,
  };
  const history = [entry, ...previousHistory].slice(0, 20);

  const status = {
    generatedAt: now,
    run: {
      id: Number(process.env.RUN_ID || 0),
      url: process.env.RUN_URL || "",
      durationSec: Number(process.env.RUN_DURATION_SEC || 0),
      result: overallResult,
    },
    links: {
      liveSite: process.env.LIVE_SITE_URL || "",
      repository: process.env.REPO_URL || "",
    },
    version: {
      sha,
      message: process.env.COMMIT_MESSAGE || "",
      author: process.env.COMMIT_AUTHOR || "",
      deployedAt: now,
    },
    stages,
    security,
    tests,
    lighthouse,
    rolledBack,
    history,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(status, null, 2) + "\n", "utf8");
  console.log(`Wrote ${outputPath}`);
}

main();
