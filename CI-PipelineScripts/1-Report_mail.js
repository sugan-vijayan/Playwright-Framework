// Builds the HTML email body from test-results/report.json.
// Also exports collectTestCases(), which 2-Report_summary.js reuses.
const fs = require('node:fs/promises');
const path = require('node:path');

const STATUS_COLOR = {
  passed: '#2e7d32',
  failed: '#c62828',
  flaky: '#ef6c00',
  skipped: '#757575',
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function getTestStatus(test) {
  if (test.status === 'skipped' || test.expectedStatus === 'skipped') return 'skipped';
  if (test.status === 'flaky') return 'flaky';
  if (test.status === 'unexpected') return 'failed';
  if (test.status === 'expected') return 'passed';

  const results = Array.isArray(test.results) ? test.results : [];
  const lastResult = results[results.length - 1];
  if (!lastResult) return 'not run';
  if (
    lastResult.status === 'passed'
    && results.slice(0, -1).some((result) => ['failed', 'timedOut'].includes(result.status))
  ) {
    return 'flaky';
  }
  return ['failed', 'timedOut'].includes(lastResult.status) ? 'failed' : lastResult.status;
}

function collectTestCases(report) {
  const cases = [];

  function visitSuite(suite, parentTitles = []) {
    const titles = suite.title && suite.title !== 'tests'
      ? [...parentTitles, suite.title]
      : parentTitles;

    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        const project = test.projectName ? ` [${test.projectName}]` : '';
        cases.push({
          title: [...titles, spec.title].filter(Boolean).join(' > ') + project,
          status: getTestStatus(test),
          annotations: Array.isArray(test.annotations) ? test.annotations : [],
        });
      }
    }

    for (const childSuite of suite.suites || []) {
      visitSuite(childSuite, titles);
    }
  }

  for (const suite of report.suites || []) {
    visitSuite(suite);
  }
  return cases;
}

// Result of the sharded "test" job, passed in by the workflow (success | failure | cancelled).
// If any shard failed, the run can never be reported as PASSED, even when every test
// that DID run passed (for example a shard that failed in global setup ran no tests).
function isTestJobFailed(testJobResult) {
  return ['failure', 'cancelled'].includes(String(testJobResult || '').toLowerCase());
}

function getOverallStatus(cases, testJobResult = process.env.TEST_JOB_RESULT) {
  return cases.length === 0 || isTestJobFailed(testJobResult) || cases.some((test) => test.status === 'failed')
    ? 'FAILED'
    : 'PASSED';
}

// A shard can fail without any failed test (e.g. global setup timeout): its tests never ran.
function getIncompleteNotice(cases, testJobResult = process.env.TEST_JOB_RESULT) {
  return isTestJobFailed(testJobResult) && !cases.some((test) => test.status === 'failed')
    ? 'A test shard failed before finishing (for example a setup timeout), so some tests did not run. The results below are incomplete.'
    : '';
}

function buildEmailHtml({ cases, environment, testType = 'all', runUrl, artifactUrl, organisation = 'Playwright E2E Framework : Sugan' }) {
  const count = (status) => cases.filter((test) => test.status === status).length;
  const overall = getOverallStatus(cases);
  const notice = getIncompleteNotice(cases);
  const cell = 'padding:6px;border:1px solid #ccc';
  // GitLab sets GITLAB_CI=true in every job, so the email shows which pipeline ran.
  const pipeline = process.env.GITLAB_CI ? 'GitLab CI/CD' : 'GitHub Actions';

  const rows = cases.length
    ? cases.map((test) => `<tr>
        <td style="${cell}">${escapeHtml(test.title)}</td>
        <td style="${cell};color:${STATUS_COLOR[test.status] || '#000'}"><b>${escapeHtml(test.status.toUpperCase())}</b></td>
      </tr>`).join('')
    : `<tr><td colspan="2" style="${cell}">No test cases were recorded.</td></tr>`;

  const links = [
    runUrl && `<a href="${escapeHtml(runUrl)}">Open ${pipeline} run</a>`,
    artifactUrl && `<a href="${escapeHtml(artifactUrl)}">Download Playwright report</a>`,
  ].filter(Boolean).join('<br>');

  const warning = notice
    ? `<p style="background:#fdecea;color:#b71c1c;padding:8px;border-left:4px solid #c62828;font-family:Arial,sans-serif"><b>Warning:</b> ${escapeHtml(notice)}</p>`
    : '';

  return `
<h1 style="margin:0;color:#1a237e;font-family:Arial,sans-serif">${escapeHtml(organisation)}</h1>
<p style="margin:2px 0 16px;color:#555;font-family:Arial,sans-serif">Automated Test Report</p>
<h2>Playwright run: ${escapeHtml(environment)} | Suite: ${escapeHtml(testType)} -
  <span style="color:${overall === 'PASSED' ? STATUS_COLOR.passed : STATUS_COLOR.failed}">${overall}</span></h2>
${warning}
<p>Pipeline: ${pipeline}</p>
<p>Total: ${cases.length} |
  <b style="color:${STATUS_COLOR.passed}">Passed: ${count('passed')}</b> |
  <b style="color:${STATUS_COLOR.failed}">Failed: ${count('failed')}</b> |
  <b style="color:${STATUS_COLOR.flaky}">Flaky: ${count('flaky')}</b> |
  Skipped: ${count('skipped')}</p>
<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">
  <tr style="background:#eee"><th style="${cell}">Test case</th><th style="${cell}">Status</th></tr>
  ${rows}
</table>
<p>${links}</p>`;
}

async function writeEmailReport() {
  const dir = path.join(process.cwd(), 'test-results');
  let cases = [];
  try {
    cases = collectTestCases(JSON.parse(await fs.readFile(path.join(dir, 'report.json'), 'utf8')));
  } catch (error) {
    console.error(`Could not read report.json: ${error.message}`);
  }

  const overall = getOverallStatus(cases);
  const html = buildEmailHtml({
    cases,
    environment: process.env.test_env || 'unknown',
    testType: process.env.test_tag || 'all',
    organisation: process.env.ORG_NAME || 'Playwright E2E Framework : Sugan',
    runUrl: process.env.GITHUB_RUN_URL || process.env.CI_PIPELINE_URL,
    artifactUrl: process.env.REPORT_ARTIFACT_URL,
  });

  await fs.writeFile(path.join(dir, 'email.html'), html, 'utf8');
  if (process.env.GITHUB_OUTPUT) {
    await fs.appendFile(process.env.GITHUB_OUTPUT, `overall=${overall}\n`, 'utf8');
  }
  console.log(`Email body written to test-results/email.html. Overall: ${overall}`);
}

if (require.main === module) {
  writeEmailReport().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { collectTestCases, buildEmailHtml, getOverallStatus, getIncompleteNotice };