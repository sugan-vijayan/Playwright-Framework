const fs = require('node:fs/promises');
const path = require('node:path');
const { collectTestCases } = require('./1-Report_mail');

function escapeMarkdown(value) {
  return String(value)
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`');
}

function buildMarkdownSummary({ cases, environment, runUrl, artifactUrl }) {
  const counts = cases.reduce((result, test) => {
    result[test.status] = (result[test.status] || 0) + 1;
    return result;
  }, {});
  const lines = [
    '# Playwright test summary',
    '',
    `**Environment:** ${escapeMarkdown(environment)}`,
    `**Total:** ${cases.length} | **Passed:** ${counts.passed || 0} | **Failed:** ${counts.failed || 0} | **Flaky:** ${counts.flaky || 0} | **Skipped:** ${counts.skipped || 0}`,
    '',
    '| Status | Test case | Annotation |',
    '| --- | --- | --- |',
    ...(cases.length
      ? cases.map((test) => {
        const annotation = test.annotations
          .map((item) => item.description || item.type)
          .filter(Boolean)
          .join('; ') || '-';
        return `| ${escapeMarkdown(test.status)} | ${escapeMarkdown(test.title)} | ${escapeMarkdown(annotation)} |`;
      })
      : ['| - | No test cases were recorded. | - |']),
  ];

  if (runUrl) {
    lines.push('', `[Open GitHub Actions run](${runUrl})`);
  }
  if (artifactUrl) {
    lines.push('', `[Download Playwright report artifact](${artifactUrl})`);
  }

  return `${lines.join('\n')}\n`;
}

async function writeSummary() {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) {
    throw new Error('GITHUB_STEP_SUMMARY is not set; this script must run in GitHub Actions.');
  }

  const reportPath = path.join(process.cwd(), 'test-results', 'report.json');
  const report = JSON.parse(await fs.readFile(reportPath, 'utf8'));
  const cases = collectTestCases(report);
  const summary = buildMarkdownSummary({
    cases,
    environment: process.env.test_env || 'unknown',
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
