const fs = require('node:fs');

const XRAY_AUTH_URL = 'https://xray.cloud.getxray.app/api/v2/authenticate';
const XRAY_IMPORT_URL = 'https://xray.cloud.getxray.app/api/v2/import/execution/junit';

function getXmlAttribute(attributes, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = attributes.match(new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? match[2] : undefined;
}

function addXrayTestKeys(junitXml, projectKey) {
  const escapedProjectKey = projectKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const testKeyPattern = new RegExp(`\\b${escapedProjectKey}-\\d+\\b`, 'i');
  let testCaseCount = 0;
  let mappedTestCaseCount = 0;

  const mappedXml = junitXml.replace(
    /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g,
    (testCase, attributes, terminator, originalBody = '') => {
      testCaseCount += 1;
      let body = originalBody;
      const propertiesMatch = body.match(/<properties\b[^>]*>([\s\S]*?)<\/properties>/i);

      if (/<properties\b/i.test(body) && !propertiesMatch) {
        throw new Error('Malformed JUnit testcase: properties element is not closed.');
      }

      const propertyTags = propertiesMatch ? propertiesMatch[1].match(/<property\b[^>]*>/gi) || [] : [];
      const testKeyProperty = propertyTags.find((tag) => getXmlAttribute(tag, 'name') === 'test_key');
      const existingTestKey = testKeyProperty && getXmlAttribute(testKeyProperty, 'value');
      const name = getXmlAttribute(attributes, 'name') || '';
      const titleKeyMatch = name.match(testKeyPattern);
      const testKey = titleKeyMatch
        ? titleKeyMatch[0].toUpperCase()
        : existingTestKey && existingTestKey.match(testKeyPattern)
          ? existingTestKey.toUpperCase()
          : undefined;

      if (!testKey) {
        return testCase;
      }
      if (existingTestKey && existingTestKey.toUpperCase() !== testKey) {
        throw new Error(`JUnit testcase key mismatch: title has ${testKey}, property has ${existingTestKey}.`);
      }

      mappedTestCaseCount += 1;
      if (!testKeyProperty) {
        const property = `<property name="test_key" value="${testKey}"/>`;
        if (propertiesMatch) {
          body = body.replace(/<\/properties>/i, `${property}</properties>`);
        } else {
          body = `<properties>${property}</properties>${body}`;
        }
      }

      return `<testcase${attributes}>${body}</testcase>`;
    },
  );

  if (testCaseCount === 0) {
    throw new Error('JUnit report contains no testcase elements.');
  }
  if (mappedTestCaseCount !== testCaseCount) {
    throw new Error(
      `Xray import cancelled: ${testCaseCount - mappedTestCaseCount} of ${testCaseCount} JUnit testcases do not have a ${projectKey}-<number> key. Add the key to each test title; no results were uploaded.`,
    );
  }

  return mappedXml;
}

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
  const report = addXrayTestKeys(fs.readFileSync(filePath, 'utf8'), projectKey);

  const url = new URL(XRAY_IMPORT_URL);
  url.searchParams.set('projectKey', projectKey);
  if (testExecutionKey) {
    url.searchParams.set('testExecKey', testExecutionKey);
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'text/xml',
    },
    body: report,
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

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { addXrayTestKeys };
