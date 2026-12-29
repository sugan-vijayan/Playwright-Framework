const fs = require('node:fs');

const XRAY_AUTH_URL = 'https://xray.cloud.getxray.app/api/v2/authenticate';
const XRAY_IMPORT_URL = 'https://xray.cloud.getxray.app/api/v2/import/execution/junit';

// Playwright writes JUnit names as "<describe> › <test title>".
const JUNIT_NAME_SEPARATOR = ' › ';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getXmlAttribute(attributes, name) {
  const escapedName = escapeRegex(name);
  const match = attributes.match(new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? match[2] : undefined;
}

// Only the test title is used. The describe block (for example "<STORY_KEY> My Leave") is ignored.
function getTestTitle(junitName) {
  const segments = junitName.split(JUNIT_NAME_SEPARATOR);
  return segments[segments.length - 1].trim();
}

/**
 * Returns the Xray Test key that must start a renamed test title, for example "PTR-45 - should ...".
 * Throws with a clear message for any title that is not ready to upload.
 */
function parseXrayTitleKey(title, projectKey, storyKey) {
  if (/\[Scenario\s+\d/i.test(title)) {
    throw new Error(
      `Title is not renamed to its Xray key yet: "${title}". Run the Xray key step first. No results were uploaded.`,
    );
  }

  const match = title.match(new RegExp(`^(${escapeRegex(projectKey)}-\\d+)\\s+-\\s+\\S`, 'i'));
  if (!match) {
    throw new Error(
      `Test title does not start with an Xray Test key: "${title}". No results were uploaded.`,
    );
  }

  const testKey = match[1].toUpperCase();
  if (storyKey && testKey === storyKey.toUpperCase()) {
    throw new Error(
      `Title key ${testKey} is the story key, not a Test key: "${title}". No results were uploaded.`,
    );
  }

  return testKey;
}

/**
 * Removes the tests marked on purpose with annotation { type: 'xray', description: 'none' }.
 * An unmarked test without a key is kept, so addXrayTestKeys still stops the upload for it.
 */
function removeUnlinkedTests(junitXml, projectKey) {
  const skippedTitles = [];
  const linkedXml = junitXml.replace(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g, (testCase, attributes, body = '') => {
    const isUnlinked = (body.match(/<property\b[^>]*>/gi) || []).some(
      (tag) => getXmlAttribute(tag, 'name') === 'xray' && getXmlAttribute(tag, 'value') === 'none',
    );
    if (!isUnlinked) return testCase;

    const title = getTestTitle(getXmlAttribute(attributes, 'name') || '');
    if (new RegExp(`^${escapeRegex(projectKey)}-\\d+\\s+-`, 'i').test(title)) {
      throw new Error(`Test has an Xray key but is also marked xray: none: "${title}". Remove the annotation. No results were uploaded.`);
    }
    skippedTitles.push(title);
    return '';
  });

  return { linkedXml, skippedTitles };
}

function addXrayTestKeys(junitXml, projectKey, storyKey) {
  let testCaseCount = 0;
  let mappedTestCaseCount = 0;
  const seenKeys = new Set();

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
      const testKey = parseXrayTitleKey(getTestTitle(name), projectKey, storyKey);

      if (existingTestKey && existingTestKey.toUpperCase() !== testKey) {
        throw new Error(`JUnit testcase key mismatch: title has ${testKey}, property has ${existingTestKey}.`);
      }
      if (seenKeys.has(testKey)) {
        throw new Error(`Duplicate Xray Test key in this run: ${testKey}. Each test title must be unique. No results were uploaded.`);
      }
      seenKeys.add(testKey);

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
      `Xray import cancelled: ${testCaseCount - mappedTestCaseCount} of ${testCaseCount} JUnit testcases could not be mapped to an Xray Test. No results were uploaded.`,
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

async function uploadJunitReport({
  report,
  projectKey,
  token,
  testExecutionKey,
}) {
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
  const storyKey = (process.env.XRAY_STORY_KEY || '').trim().toUpperCase();
  const filePath = process.env.XRAY_JUNIT_FILE || 'test-results/junit-results.xml';

  if (!clientId || !clientSecret) {
    throw new Error('Set XRAY_CLIENT_ID and XRAY_CLIENT_SECRET GitHub repository secrets.');
  }
  if (!projectKey) {
    throw new Error('Set XRAY_PROJECT_KEY to the Jira project key, for example PTR.');
  }
  if (storyKey && !new RegExp(`^${escapeRegex(projectKey)}-\\d+$`).test(storyKey)) {
    throw new Error(`XRAY_STORY_KEY must be a ${projectKey} issue key, for example ${projectKey}-30.`);
  }
  if (!storyKey) {
    console.warn('XRAY_STORY_KEY is not set: the story-key guard is skipped for this run.');
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(`JUnit report not found: ${filePath}`);
  }

  const { linkedXml, skippedTitles } = removeUnlinkedTests(fs.readFileSync(filePath, 'utf8'), projectKey);
  if (skippedTitles.length > 0) {
    console.warn(`::warning title=Tests not in Xray::${skippedTitles.length} test(s) marked xray: none were not uploaded: ${skippedTitles.join('; ')}`);
  }
  if (skippedTitles.length > 0 && !/<testcase\b/.test(linkedXml)) {
    console.warn('Every test in this run is marked xray: none. Nothing was uploaded to Xray.');
    return;
  }

  const report = addXrayTestKeys(linkedXml, projectKey, storyKey);
  const token = await authenticate(clientId, clientSecret);
  const result = await uploadJunitReport({
    report,
    projectKey,
    token,
    testExecutionKey,
  });

  console.log(`Imported JUnit results into Xray project ${projectKey}.`);
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'uploaded=true\n');
  }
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

module.exports = { addXrayTestKeys, getTestTitle, parseXrayTitleKey, removeUnlinkedTests };
