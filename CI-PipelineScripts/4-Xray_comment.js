// Builds the Xray/Jira run-history comment: environment, suite, result,
// and every test case that ran with its status.
// Reads test-results/report.json (merged shard report) and writes the
// comment body to test-results/xray-comment.txt.
const fs = require('node:fs/promises');
const path = require('node:path');
const { collectTestCases, getOverallStatus, getIncompleteNotice } = require('./1-Report_mail');

const TEST_KEY_PATTERN = /[A-Z]+-\d+/;

function describeTest(test) {
  const keyMatch = String(test.title).match(TEST_KEY_PATTERN);
  const label = keyMatch ? `${keyMatch[0]} - ${test.title.slice(keyMatch.index + keyMatch[0].length).replace(/^\s*-\s*/, '')}` : test.title;
  return `- ${label}: ${String(test.status).toUpperCase()}`;
}

async function buildXrayComment() {
  const dir = path.join(process.cwd(), 'test-results');
  let cases = [];
  try {
    cases = collectTestCases(JSON.parse(await fs.readFile(path.join(dir, 'report.json'), 'utf8')));
  } catch (error) {
    console.error(`Could not read report.json: ${error.message}`);
  }

  const environment = process.env.TEST_ENV || 'unknown';
  const suite = process.env.TEST_TAG || 'all';
  const testJobResult = process.env.TEST_RESULT || 'unknown';
  const runUrl = process.env.RUN_URL || '';
  // GitLab sets GITLAB_CI=true in every job, so the comment shows which pipeline ran.
  const pipeline = process.env.GITLAB_CI ? 'GitLab CI/CD' : 'GitHub Actions';
  const overall = getOverallStatus(cases, testJobResult);
  const notice = getIncompleteNotice(cases, testJobResult);

  const lines = [
    'Playwright CI run',
    `Pipeline: ${pipeline}`,
    `Environment: ${environment}`,
    `Suite: ${suite}`,
    `Result: ${testJobResult}`,
    `Overall: ${overall}`,
    `Time: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`,
    runUrl && `Run: ${runUrl}`,
    '',
  ].filter(Boolean);

  if (notice) lines.push(`Warning: ${notice}`, '');

  if (cases.length) {
    const count = (status) => cases.filter((test) => test.status === status).length;
    lines.push(
      `Test cases (${cases.length}): Passed ${count('passed')}, Failed ${count('failed')}, Flaky ${count('flaky')}, Skipped ${count('skipped')}`,
      '',
      ...cases.map(describeTest),
    );
  } else {
    lines.push('No test cases were recorded.');
  }

  const comment = `${lines.join('\n')}\n`;
  await fs.writeFile(path.join(dir, 'xray-comment.txt'), comment, 'utf8');
  console.log(comment);
}

if (require.main === module) {
  buildXrayComment().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { buildXrayComment, describeTest };
