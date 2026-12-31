// Adds the test-case table to the GitHub Actions run "Summary" page.
const fs = require('node:fs/promises');
const path = require('node:path');
const { collectTestCases, getOverallStatus } = require('./1-Report_mail');

function escapeMarkdown(value) {
  return String(value)
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`');
}

function buildMarkdownSummary({ cases, environment, testType = 'all', runUrl, artifactUrl, organisation = 'Playwright E2E Framework : Sugan' }) {
  const count = (status) => cases.filter((test) => test.status === status).length;
  const lines = [
    `# ${organisation} - Playwright test summary - ${getOverallStatus(cases)}`,
    '',
    `**Environment:** ${escapeMarkdown(environment)} | **Suite:** ${escapeMarkdown(testType)}`,
    `**Total:** ${cases.length} | **Passed:** ${count('passed')} | **Failed:** ${count('failed')} | **Flaky:** ${count('flaky')} | **Skipped:** ${count('skipped')}`,
    '',
    '| Status | Test case |',
    '| --- | --- |',
    ...(cases.length
      ? cases.map((test) => `| ${escapeMarkdown(test.status)} | ${escapeMarkdown(test.title)} |`)
      : ['| - | No test cases were recorded. |']),
  ];

  if (runUrl) lines.push('', `[Open GitHub Actions run](${runUrl})`);
  if (artifactUrl) lines.push('', `[Download Playwright report artifact](${artifactUrl})`);

  return `${lines.join('\n')}\n`;
}

async function writeSummary() {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) {
    throw new Error('GITHUB_STEP_SUMMARY is not set; this script must run in GitHub Actions.');
  }

  const reportPath = path.join(process.cwd(), 'test-results', 'report.json');
  const cases = collectTestCases(JSON.parse(await fs.readFile(reportPath, 'utf8')));
  const summary = buildMarkdownSummary({
    cases,
    environment: process.env.test_env || 'unknown',
    testType: process.env.test_tag || 'all',
    organisation: process.env.ORG_NAME || 'Playwright E2E Framework : Sugan',
    runUrl: process.env.GITHUB_RUN_URL,
    artifactUrl: process.env.REPORT_ARTIFACT_URL,
  });
  await fs.appendFile(summaryPath, summary, 'utf8');
  console.log(`Added ${cases.length} test cases to the GitHub Actions summary.`);
}

if (require.main === module) {
  writeSummary().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { buildMarkdownSummary };