const fs = require('node:fs/promises');
const path = require('node:path');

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
  if (test.status === 'skipped' || test.expectedStatus === 'skipped') {
    return 'skipped';
  }
  if (test.status === 'flaky') {
    return 'flaky';
  }
  if (test.status === 'unexpected') {
    return 'failed';
  }
  if (test.status === 'expected') {
    return 'passed';
  }

  const results = Array.isArray(test.results) ? test.results : [];
  const lastResult = results[results.length - 1];
  if (!lastResult) {
    return 'not run';
  }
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

function buildEmailHtml({ cases, environment, runUrl, artifactUrl }) {
  const counts = cases.reduce((result, test) => {
    result[test.status] = (result[test.status] || 0) + 1;
    return result;
  }, {});
  const list = cases.length
    ? cases.map((test) => {
      const annotation = test.annotations
        .map((item) => item.description || item.type)
        .filter(Boolean)
        .join('; ');
      const note = annotation ? `<br><small>Annotation: ${escapeHtml(annotation)}</small>` : '';
      return `<li><strong>${escapeHtml(test.status)}</strong>: ${escapeHtml(test.title)}${note}</li>`;
    }).join('')
    : '<li>No test cases were recorded.</li>';
  const links = [
    runUrl && `<p><a href="${escapeHtml(runUrl)}">Open GitHub Actions run</a></p>`,
    artifactUrl && `<p><a href="${escapeHtml(artifactUrl)}">Download Playwright report artifact</a></p>`,
  ].filter(Boolean).join('');
  const summary = ['passed', 'failed', 'flaky', 'skipped', 'not run']
    .filter((status) => counts[status])
    .map((status) => `${status}: ${counts[status]}`)
    .join(' | ') || 'No test cases recorded';

  return [
    `<h2>Playwright run: ${escapeHtml(environment)}</h2>`,
    `<p>${escapeHtml(summary)}</p>`,
    '<h3>Test cases</h3>',
    `<ul>${list}</ul>`,
    links,
  ].join('');
}

async function sendEmail() {
  const required = [
    'M365_TENANT_ID',
    'M365_CLIENT_ID',
    'M365_CLIENT_SECRET',
    'REPORT_FROM_EMAIL',
    'REPORT_TO_EMAIL',
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required email configuration: ${missing.join(', ')}`);
  }

  const reportPath = path.join(process.cwd(), 'test-results', 'report.json');
  const report = JSON.parse(await fs.readFile(reportPath, 'utf8'));
  const cases = collectTestCases(report);
  const tokenResponse = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(process.env.M365_TENANT_ID)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.M365_CLIENT_ID,
        client_secret: process.env.M365_CLIENT_SECRET,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
    },
  );
  if (!tokenResponse.ok) {
    throw new Error(`Microsoft identity token request failed with HTTP ${tokenResponse.status}.`);
  }
  const { access_token: accessToken } = await tokenResponse.json();
  if (!accessToken) {
    throw new Error('Microsoft identity response did not contain an access token.');
  }

  const runNumber = process.env.GITHUB_RUN_NUMBER || 'unknown';
  const environment = process.env.test_env || 'unknown';
  const message = {
    message: {
      subject: `Playwright results - ${environment} - run #${runNumber}`,
      body: {
        contentType: 'HTML',
        content: buildEmailHtml({
          cases,
          environment,
          runUrl: process.env.GITHUB_RUN_URL,
          artifactUrl: process.env.REPORT_ARTIFACT_URL,
        }),
      },
      toRecipients: process.env.REPORT_TO_EMAIL.split(/[;,]/)
        .map((address) => address.trim())
        .filter(Boolean)
        .map((address) => ({ emailAddress: { address } })),
    },
    saveToSentItems: false,
  };
  if (message.message.toRecipients.length === 0) {
    throw new Error('REPORT_TO_EMAIL must contain at least one recipient address.');
  }

  const mailResponse = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(process.env.REPORT_FROM_EMAIL)}/sendMail`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    },
  );
  if (!mailResponse.ok) {
    throw new Error(`Microsoft Graph sendMail failed with HTTP ${mailResponse.status}.`);
  }
  console.log(`Playwright report email sent for ${environment}, run #${runNumber}.`);
}

if (require.main === module) {
  sendEmail().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { buildEmailHtml, collectTestCases };
