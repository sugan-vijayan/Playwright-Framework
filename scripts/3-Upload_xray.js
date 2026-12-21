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
 * 3. Line 14 — Find the Jira test-key pattern (e.g. PTR-101)
 *    new RegExp(`\\b${escapedProjectKey}-\\d+\\b`, 'i')
 *    → builds e.g. \bPTR-\d+\b
 *
 *      \b      word boundary — won't match inside "XPTR-1"
 *      PTR-    the literal project key
 *      \d+     one or more digits
 *      \b      word boundary at the end
 *
 *    Matches PTR-101, PTR-9999 — used to find the test key in titles.
 *
 * 4. Line 19 — Match whole <testcase> elements (the big replace regex)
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
 * 5. Line 23 — Find the <properties> block
 *    /<properties\b[^>]*>([\s\S]*?)<\/properties>/i
 *
 *    Same lazy [\s\S]*? trick — captures everything between
 *    <properties> and </properties> so the test_key <property> tag can be
 *    inserted right before the closing tag.
 *
 * 6. Line 29 — Find <property ...> tags
 *    /<property\b[^>]*>/gi
 *
 *    Grabs each self-contained <property name="..." value="..."/> tag
 *    (/gi = global + case-insensitive) so an existing test_key can be
 *    detected instead of duplicated.
 *
 * 7. Line 88 — Strip quotes from the auth token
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
 *  - Standalone Node script (CommonJS): reads the Playwright JUnit XML
 *    report, maps each <testcase> to an Xray test key (e.g. PTR-123),
 *    authenticates to Xray Cloud, and imports the results.
 *  - Runs AFTER `npx playwright test` produces test-results/junit-results.xml
 *    (the junit reporter is configured in playwright.config.ts).
 *
 * WHY
 *  - Xray Cloud imports JUnit natively, but it needs each test linked to a
 *    Jira/Xray test issue via a <property name="test_key" .../> tag.
 *  - Playwright test titles already contain keys like "PTR-101: ...", so this
 *    script scrapes the key from the title and injects the property — no
 *    test code changes needed.
 *  - FAIL-FAST BY DESIGN: if ANY testcase lacks a <projectKey>-<number> key,
 *    the whole upload is cancelled (partial results would corrupt the Xray
 *    run). Same for title/property key mismatches.
 *
 * HOW — STEP BY STEP
 *  1. main() reads env vars: XRAY_CLIENT_ID, XRAY_CLIENT_SECRET (API creds),
 *     XRAY_PROJECT_KEY (Jira project, e.g. PTR), optional
 *     XRAY_TEST_EXECUTION_KEY (to add results into an existing Xray run),
 *     XRAY_JUNIT_FILE (defaults to test-results/junit-results.xml).
 *     Missing creds/project or missing XML file → throw before any network call.
 *  2. authenticate() POSTs client_id/client_secret to the Xray auth API,
 *     returns a Bearer token (response text is unquoted).
 *  3. addXrayTestKeys() rewrites the JUnit XML:
 *     - regex-scans every <testcase> element
 *     - getXmlAttribute() pulls name=/value= attrs safely (handles quotes)
 *     - finds a <PROJECT>-\d+ key in the testcase NAME first, else falls back
 *       to an existing test_key property; both present but different → throw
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
 *  - The project key is escaped before building testKeyPattern, so keys like
 *    "P+TR" can't break the regex.
 *
 * CALLERS
 *  - CI pipeline / npm script runs it after Playwright (check package.json
 *    scripts, e.g. an "upload:xray" step). Not imported by tests.
 * ──────────────────────────────────────────────────────────────────────────
 */
