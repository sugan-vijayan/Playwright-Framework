const fs = require('node:fs');
const path = require('node:path');

const XRAY_AUTH_URL = 'https://xray.cloud.getxray.app/api/v2/authenticate';
const XRAY_IMPORT_URL = 'https://xray.cloud.getxray.app/api/v2/import/execution/junit';
const DEFAULT_MAPPING_FILE = path.resolve(
  __dirname,
  '../.ai-agents/workflow/xray-test-mappings.json',
);

function getXmlAttribute(attributes, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = attributes.match(new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? match[2] : undefined;
}

function loadXrayTestMappings(filePath = DEFAULT_MAPPING_FILE) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  let mappings;
  try {
    mappings = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read Xray scenario mapping file: ${error.message}`);
  }

  if (!mappings || typeof mappings !== 'object' || Array.isArray(mappings)) {
    throw new Error('Xray scenario mapping file must contain a JSON object.');
  }

  return mappings;
}

function getXrayTestKey(testTitle, projectKey, mappings, existingTestKey) {
  const escapedProjectKey = projectKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const scenarioPattern = new RegExp(
    `\\b(${escapedProjectKey}-\\d+)\\s+\\[Scenario\\s+(\\d+(?:\\.\\d+)*)\\]`,
    'i',
  );
  const scenarioMatch = testTitle.match(scenarioPattern);
  const testKeyPattern = new RegExp(`\\b${escapedProjectKey}-\\d+\\b`, 'i');

  if (!scenarioMatch) {
    const titleKeys = testTitle.match(
      new RegExp(testKeyPattern.source, 'ig'),
    );
    const existingKeyMatch =
      existingTestKey && existingTestKey.match(testKeyPattern);
    const legacyTestKey =
      (titleKeys && titleKeys[titleKeys.length - 1]) ||
      (existingKeyMatch && existingKeyMatch[0]);
    if (!legacyTestKey) {
      throw new Error(
        `Test title has no Xray mapping or legacy test key: "${testTitle}".`,
      );
    }
    return legacyTestKey.toUpperCase();
  }

  const storyKey = scenarioMatch[1].toUpperCase();
  const scenarioId = scenarioMatch[2];
  const scenarioMappings = mappings[storyKey];
  const testKey = scenarioMappings && scenarioMappings[scenarioId];
  const mappedTestKeyPattern = new RegExp(`^${escapedProjectKey}-\\d+$`, 'i');
  if (
    typeof testKey !== 'string' ||
    !mappedTestKeyPattern.test(testKey)
  ) {
    throw new Error(
      `No valid Xray Test key is mapped for ${storyKey} / Scenario ${scenarioId}. Update the Xray scenario mapping file; no results were uploaded.`,
    );
  }

  return testKey.toUpperCase();
}

function addXrayTestKeys(junitXml, projectKey, xrayTestMappings) {
  if (
    !xrayTestMappings ||
    typeof xrayTestMappings !== 'object' ||
    Array.isArray(xrayTestMappings)
  ) {
    throw new Error('A valid Xray scenario mapping object is required.');
  }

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
      const testKey = getXrayTestKey(
        name,
        projectKey,
        xrayTestMappings,
        existingTestKey,
      );
      if (existingTestKey && existingTestKey.toUpperCase() !== testKey) {
        throw new Error(`JUnit testcase key mismatch: mapping has ${testKey}, property has ${existingTestKey}.`);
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
  const filePath = process.env.XRAY_JUNIT_FILE || 'test-results/junit-results.xml';
  const mappingFile =
    process.env.XRAY_TEST_MAPPING_FILE || DEFAULT_MAPPING_FILE;

  if (!clientId || !clientSecret) {
    throw new Error('Set XRAY_CLIENT_ID and XRAY_CLIENT_SECRET GitHub repository secrets.');
  }
  if (!projectKey) {
    throw new Error('Set XRAY_PROJECT_KEY to the Jira project key, for example PTR.');
  }
  if (!fs.existsSync(filePath)) {
    throw new Error(`JUnit report not found: ${filePath}`);
  }

  const xrayTestMappings = loadXrayTestMappings(mappingFile);
  const report = addXrayTestKeys(
    fs.readFileSync(filePath, 'utf8'),
    projectKey,
    xrayTestMappings,
  );
  const token = await authenticate(clientId, clientSecret);
  const result = await uploadJunitReport({
    report,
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

module.exports = { addXrayTestKeys, loadXrayTestMappings };


/*
 * ──────────────────────────────────────────────────────────────────────────
 * REGEX CHEAT-SHEET — every pattern used in this file, explained
 * ──────────────────────────────────────────────────────────────────────────
 *
 * 1. Lines 7 & 13 — Escape special characters (getXmlAttribute + projectKey)
 *    name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
 *
 *    [.*+?^${}()|[\]\\]  → matches any regex special char (. * + ? ^ $ { } ( ) | [ ] \)
 *    '\\$&'             → replaces it with a backslash + itself
 *
 *    WHY: if `name`/`projectKey` contained regex symbols they would break
 *    the RegExp built later. This makes them literal.
 *    Example: project key "P.TR" → "P\.TR" so "." matches only a real dot.
 *
 * 2. Line 8 — Find an XML attribute (getXmlAttribute)
 *    new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i')
 *
 *    Matches things like:   name="test_key"   or   name='test_key'
 *
 *      (?:^|\s)   attribute must start at string start OR after a space
 *                 (so "data-name" does NOT match "name")
 *      \s*=\s*    the "=" sign with optional spaces around it
 *      (["'])     the opening quote — remembered as group 1
 *      (.*?)      the attribute value — lazy, stops at first closing quote
 *      \1         must be the SAME quote type that opened it
 *      'i'        case-insensitive
 *
 *    Returns match[2] → the attribute's value.
 *
 * 3. getMappedXrayTestKey() finds the story key and scenario ID in each
 *    title, then resolves the actual Xray Test key from the mapping object.
 *
 *      \b      word boundary — won't match inside "XPTR-1"
 *      PTR-    the literal project key
 *      \d+     one or more digits
 *      \b      word boundary at the end
 *
 * 4. Match whole <testcase> elements (the big replace regex)
 *    /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g
 *
 *      <testcase\b            opening tag (\b stops <testcases> matching)
 *      ([^>]*?)               attributes — lazy, up to the first ">"
 *      (\/>|> ... </testcase>)  either self-closing "/>" OR ">body</testcase>"
 *      [\s\S]*?               body — ANY char INCLUDING newlines
 *                             (. alone does NOT match \n — that's why [\s\S])
 *      *?  (lazy)             stop at the FIRST closing tag, not the last
 *      /g                     global — process ALL testcases in one pass
 *
 *    The callback then rebuilds each testcase with the injected property.
 *
 * 5. Find the <properties> block
 *    /<properties\b[^>]*>([\s\S]*?)<\/properties>/i
 *
 *    Same lazy [\s\S]*? trick — captures everything between
 *    <properties> and </properties> so the test_key <property> tag can be
 *    inserted right before the closing tag.
 *
 * 6. Find <property ...> tags
 *    /<property\b[^>]*>/gi
 *
 *    Grabs each self-contained <property name="..." value="..."/> tag
 *    (/gi = global + case-insensitive) so an existing test_key can be
 *    detected instead of duplicated.
 *
 * 7. Strip quotes from the auth token
 *    token.replace(/^"|"$/g, '')
 *
 *      ^"   double-quote at the START of the string
 *      "$   double-quote at the END of the string
 *
 *    Removes surrounding quotes the API may wrap the token in
 *    → clean Bearer token.
 *
 * ── Two workhorse tricks to remember ─────────────────────────────────────
 *   [\s\S]  = "any character, including newlines"  (. skips \n by default)
 *   *?      = lazy match — stop at the FIRST closing tag, not the last
 * ──────────────────────────────────────────────────────────────────────────
 *//*
 * ──────────────────────────────────────────────────────────────────────────
 * BULLETIN — How this script works (JUnit → Xray upload)
 * ──────────────────────────────────────────────────────────────────────────
 *
 * WHAT
 *  - Standalone Node script (CommonJS): reads Playwright JUnit XML and the
 *    checked-in scenario-to-Xray-key mapping, then imports results to Xray.
 *  - Runs AFTER `npx playwright test` produces test-results/junit-results.xml
 *    (the junit reporter is configured in playwright.config.ts).
 *
 * WHY
 *  - Xray Cloud imports JUnit natively, but it needs each test linked to a
 *    Jira/Xray test issue via a <property name="test_key" .../> tag.
 *  - Titles keep the Jira story key and scenario ID. The mapping file
 *    supplies the actual Xray Test key, which is injected as a JUnit property.
 *  - FAIL-FAST BY DESIGN: if ANY testcase lacks a valid scenario mapping, the
 *    whole upload is cancelled; no partial results are uploaded.
 *
 * HOW — STEP BY STEP
 *  1. main() reads env vars: XRAY_CLIENT_ID, XRAY_CLIENT_SECRET (API creds),
 *     XRAY_PROJECT_KEY (Jira project, e.g. PTR), optional
 *     XRAY_TEST_EXECUTION_KEY (to add results into an existing Xray run),
 *     XRAY_JUNIT_FILE (defaults to test-results/junit-results.xml), and
 *     optional XRAY_TEST_MAPPING_FILE (defaults to the checked-in mapping).
 *     Missing credentials, project, report, or mapping → throw before upload.
 *  2. authenticate() POSTs client_id/client_secret to the Xray auth API,
 *     returns a Bearer token (response text is unquoted).
 *  3. addXrayTestKeys() rewrites the JUnit XML:
 *     - regex-scans every <testcase> element
 *     - getXmlAttribute() pulls name=/value= attrs safely (handles quotes)
 *     - finds the story/scenario pair in the testcase NAME and looks up its
 *       Xray Test key in the mapping file
 *     - rejects missing mappings and mismatched existing test_key properties
 *     - injects <property name="test_key" value="KEY"/> into <properties>
 *       (creates the block if missing)
 *     - counts testcases; zero found or any unmapped → throw, no upload
 *  4. uploadJunitReport() POSTs the rewritten XML to
 *     /api/v2/import/execution/junit?projectKey=...(&testExecKey=...) with
 *     Authorization: Bearer <token> and Content-Type: text/xml.
 *  5. Prints the Xray Test Execution ID/key on success; errors print message
 *     and exit code 1.
 *
 * KEY CONCEPTS
 *  - require.main === module guard: main() only runs when executed directly
 *    (node 3-Upload_xray.js), not when required as a module — that's why
 *    addXrayTestKeys is exported for unit tests.
 *  - getXmlAttribute escapes regex chars in the attr name before matching —
 *    prevents regex injection from unexpected attribute names.
 *  - Both story and Xray Test keys are validated against the configured
 *    project key before the JUnit property is written.
 *
 * CALLERS
 *  - CI pipeline / npm script runs it after Playwright (check package.json
 *    scripts, e.g. an "upload:xray" step). Not imported by tests.
 * ──────────────────────────────────────────────────────────────────────────
 */
