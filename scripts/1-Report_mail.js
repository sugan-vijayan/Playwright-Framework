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

function getOverallStatus(cases) {
  return cases.length === 0 || cases.some((test) => test.status === 'failed')
    ? 'FAILED'
    : 'PASSED';
}

function buildEmailHtml({ cases, environment, runUrl, artifactUrl, organisation = 'Plawright E2E Framework : Sugan' }) {
  const count = (status) => cases.filter((test) => test.status === status).length;
  const overall = getOverallStatus(cases);
  const cell = 'padding:6px;border:1px solid #ccc';

  const rows = cases.length
    ? cases.map((test) => `<tr>
        <td style="${cell}">${escapeHtml(test.title)}</td>
        <td style="${cell};color:${STATUS_COLOR[test.status] || '#000'}"><b>${escapeHtml(test.status.toUpperCase())}</b></td>
      </tr>`).join('')
    : `<tr><td colspan="2" style="${cell}">No test cases were recorded.</td></tr>`;

  const links = [
    runUrl && `<a href="${escapeHtml(runUrl)}">Open GitHub Actions run</a>`,
    artifactUrl && `<a href="${escapeHtml(artifactUrl)}">Download Playwright report</a>`,
  ].filter(Boolean).join('<br>');

  return `
<h1 style="margin:0;color:#1a237e;font-family:Arial,sans-serif">${escapeHtml(organisation)}</h1>
<p style="margin:2px 0 16px;color:#555;font-family:Arial,sans-serif">Automated Test Report</p>
<h2>Playwright run: ${escapeHtml(environment)} -
  <span style="color:${overall === 'PASSED' ? STATUS_COLOR.passed : STATUS_COLOR.failed}">${overall}</span></h2>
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
    organisation: process.env.ORG_NAME || 'Plawright E2E Framework : Sugan',
    runUrl: process.env.GITHUB_RUN_URL,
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

module.exports = { collectTestCases, buildEmailHtml, getOverallStatus };