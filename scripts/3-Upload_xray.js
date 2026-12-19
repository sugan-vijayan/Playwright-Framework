const fs = require('node:fs');

const XRAY_AUTH_URL = 'https://xray.cloud.getxray.app/api/v2/authenticate';
const XRAY_IMPORT_URL = 'https://xray.cloud.getxray.app/api/v2/import/execution/junit/multipart';

async function authenticate(clientId, clientSecret) {
  const response = await fetch(XRAY_AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    throw new Error(`Xray authentication failed (${response.status}): ${await response.text()}`);
  }

  const token = await response.text();
  return token.replace(/^"|"$/g, '');
}

async function uploadJunitReport({ filePath, projectKey, token, testExecutionKey }) {
  const report = fs.readFileSync(filePath);
  const form = new FormData();
  form.append('results', new Blob([report], { type: 'application/xml' }), 'junit-results.xml');

  const url = new URL(XRAY_IMPORT_URL);
  url.searchParams.set('projectKey', projectKey);
  if (testExecutionKey) {
    url.searchParams.set('testExecKey', testExecutionKey);
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`Xray JUnit import failed (${response.status}): ${await response.text()}`);
  }

  return response.json();
}

async function main() {
  const clientId = process.env.XRAY_CLIENT_ID;
  const clientSecret = process.env.XRAY_CLIENT_SECRET;
  const projectKey = process.env.XRAY_PROJECT_KEY;
  const testExecutionKey = process.env.XRAY_TEST_EXECUTION_KEY;
  const filePath = process.env.XRAY_JUNIT_FILE || 'test-results/junit-results.xml';

  if (!clientId || !clientSecret) {
    throw new Error('Set XRAY_CLIENT_ID and XRAY_CLIENT_SECRET GitHub repository secrets.');
  }
  if (!projectKey) {
    throw new Error('Set XRAY_PROJECT_KEY to the Jira project key, for example PTR.');
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(`JUnit report not found: ${filePath}`);
  }

  const token = await authenticate(clientId, clientSecret);
  const result = await uploadJunitReport({
    filePath,
    projectKey,
    token,
    testExecutionKey,
  });

  console.log(`Imported JUnit results into Xray project ${projectKey}.`);
  if (result.id) {
    console.log(`Xray Test Execution ID: ${result.id}`);
  }
  if (result.key) {
    console.log(`Xray Test Execution key: ${result.key}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
