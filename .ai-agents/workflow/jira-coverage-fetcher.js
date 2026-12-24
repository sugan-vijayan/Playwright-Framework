#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

const PLAN_DIRECTORY = path.resolve(__dirname, "plans");
const REPORT_DIRECTORY = path.resolve(__dirname, "reports");
const DEFAULT_XRAY_GRAPHQL_URL =
  "https://xray.cloud.getxray.app/api/v2/graphql";
const XRAY_AUTH_URL = "https://xray.cloud.getxray.app/api/v2/authenticate";
const MAX_TESTS_PER_QUERY = 50;
const REQUEST_TIMEOUT_MS = 30_000;

function loadLocalEnvironment() {
  const localEnvironmentPath = path.resolve(
    __dirname,
    "../../environmentConfig/.env.local",
  );

  if (!fs.existsSync(localEnvironmentPath)) {
    return;
  }

  const result = dotenv.config({ path: localEnvironmentPath, quiet: true });
  if (result.error) {
    throw new Error(
      `Could not load local environment configuration: ${result.error.message}`,
    );
  }
}

function validateIssueKey(issueKey) {
  if (!/^[A-Z][A-Z0-9_]*-\d+$/i.test(issueKey)) {
    throw new Error(`Invalid Jira issue key: "${issueKey}"`);
  }

  return issueKey.toUpperCase();
}

function resolveWorkflowPath(filePath, directory, description) {
  const resolvedPath = path.resolve(directory, filePath);
  const relativePath = path.relative(directory, resolvedPath);
  if (
    relativePath === ".." ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error(`${description} must stay inside ${directory}.`);
  }
  return resolvedPath;
}

function parseCliArguments(args) {
  const storyKey = args[0];
  let planPath;
  let reportPath;

  for (let index = 1; index < args.length; index += 1) {
    const option = args[index];
    if (option !== "--plan" && option !== "--report") {
      throw new Error(`Unknown coverage option "${option}".`);
    }

    const value = args[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Coverage option "${option}" requires a path.`);
    }

    if (option === "--plan") {
      planPath = value;
    } else {
      reportPath = value;
    }
    index += 1;
  }

  return { storyKey, planPath, reportPath };
}

function getCredentials(environment = process.env) {
  const requiredNames = [
    "JIRA_BASE_URL",
    "JIRA_USER_EMAIL",
    "JIRA_API_TOKEN",
    "XRAY_CLIENT_ID",
    "XRAY_CLIENT_SECRET",
  ];
  const missingNames = requiredNames.filter((name) => !environment[name]);

  if (missingNames.length > 0) {
    throw new Error(
      `Set the required environment variables: ${missingNames.join(", ")}`,
    );
  }

  let jiraBaseUrl;
  try {
    jiraBaseUrl = new URL(environment.JIRA_BASE_URL);
  } catch {
    throw new Error("JIRA_BASE_URL must be a valid HTTPS URL.");
  }

  if (
    jiraBaseUrl.protocol !== "https:" ||
    jiraBaseUrl.username ||
    jiraBaseUrl.password ||
    jiraBaseUrl.search ||
    jiraBaseUrl.hash
  ) {
    throw new Error(
      "JIRA_BASE_URL must be HTTPS and must not contain credentials, query parameters, or a fragment.",
    );
  }

  const xrayGraphqlUrl =
    environment.XRAY_GRAPHQL_URL || DEFAULT_XRAY_GRAPHQL_URL;
  let validatedXrayGraphqlUrl;
  try {
    validatedXrayGraphqlUrl = new URL(xrayGraphqlUrl);
  } catch {
    throw new Error("XRAY_GRAPHQL_URL must be a valid HTTPS URL.");
  }

  if (
    validatedXrayGraphqlUrl.protocol !== "https:" ||
    validatedXrayGraphqlUrl.username ||
    validatedXrayGraphqlUrl.password
  ) {
    throw new Error(
      "XRAY_GRAPHQL_URL must be HTTPS and must not contain credentials.",
    );
  }

  return {
    jiraBaseUrl: jiraBaseUrl.toString().replace(/\/+$/, ""),
    jiraUserEmail: environment.JIRA_USER_EMAIL,
    jiraApiToken: environment.JIRA_API_TOKEN,
    xrayClientId: environment.XRAY_CLIENT_ID,
    xrayClientSecret: environment.XRAY_CLIENT_SECRET,
    xrayGraphqlUrl: validatedXrayGraphqlUrl.toString(),
  };
}

async function requestJson(url, options, serviceName) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(
      `Could not connect to ${serviceName}: ${error.message}`,
    );
  }

  if (!response.ok) {
    const statusMessage =
      response.status === 401
        ? "authentication failed"
        : response.status === 403
          ? "the account lacks permission"
          : response.status === 404
            ? "the issue or endpoint was not found or is not visible"
            : `request failed with HTTP ${response.status}`;
    throw new Error(`${serviceName} ${statusMessage}.`);
  }

  try {
    return await response.json();
  } catch {
    throw new Error(`${serviceName} returned invalid JSON.`);
  }
}

async function fetchJiraIssue(issueKey, credentials) {
  const issueUrl = new URL(
    `/rest/api/3/issue/${encodeURIComponent(issueKey)}`,
    credentials.jiraBaseUrl,
  );
  issueUrl.searchParams.set("fields", "summary,issuetype,issuelinks");

  const authorization = Buffer.from(
    `${credentials.jiraUserEmail}:${credentials.jiraApiToken}`,
  ).toString("base64");

  const issue = await requestJson(
    issueUrl,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${authorization}`,
      },
    },
    "Jira",
  );

  if (!issue.key || !issue.fields) {
    throw new Error(`Jira returned incomplete issue data for ${issueKey}.`);
  }

  return issue;
}

function getLinkedIssueReferences(issue) {
  const issueLinks = issue.fields.issuelinks;
  if (!Array.isArray(issueLinks)) {
    throw new Error(
      `Jira did not return issue links for ${issue.key}; verify the account can browse this issue.`,
    );
  }

  const references = new Map();
  for (const link of issueLinks) {
    const linkType = link.type || {};
    const linkedIssues = [
      {
        issue: link.outwardIssue,
        relation: linkType.outward || linkType.name || "Unknown",
      },
      {
        issue: link.inwardIssue,
        relation: linkType.inward || linkType.name || "Unknown",
      },
    ];

    for (const linked of linkedIssues) {
      if (!linked.issue || !linked.issue.key) {
        continue;
      }

      const current = references.get(linked.issue.key) || {
        key: linked.issue.key,
        issueType: linked.issue.fields?.issuetype?.name || "",
        relations: [],
      };

      if (!current.issueType && linked.issue.fields?.issuetype?.name) {
        current.issueType = linked.issue.fields.issuetype.name;
      }
      if (!current.relations.includes(linked.relation)) {
        current.relations.push(linked.relation);
      }
      references.set(linked.issue.key, current);
    }
  }

  return [...references.values()];
}

function extractText(value) {
  if (typeof value === "string") {
    return value.trim();
  }
  if (!value || typeof value !== "object") {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map(extractText).filter(Boolean).join("\n");
  }
  if (value.type === "hardBreak") {
    return "\n";
  }

  const isBlock = [
    "doc",
    "paragraph",
    "heading",
    "listItem",
    "blockquote",
    "bulletList",
    "orderedList",
  ].includes(value.type);
  const content = Array.isArray(value.content)
    ? value.content.map(extractText).join(isBlock ? "\n" : "")
    : "";
  const text = typeof value.text === "string" ? value.text : "";
  const result = `${text}${content}`;

  return isBlock ? result.trim() : result;
}

function parsePlanScenarios(planText) {
  const scenarios = [];
  const scenarioHeading = /^####\s+(\d+(?:\.\d+)*)(?:\.)?\s+(.+)$/gm;
  let match;

  while ((match = scenarioHeading.exec(planText)) !== null) {
    const duplicateId = new RegExp(
      `^${match[1].replace(/\./g, "\\.")}(?:\\.)?\\s+`,
    );
    scenarios.push({
      id: match[1],
      name: match[2].trim().replace(duplicateId, "").trim(),
    });
  }

  return scenarios;
}

async function authenticateXray(credentials) {
  let response;
  try {
    response = await fetch(XRAY_AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: credentials.xrayClientId,
        client_secret: credentials.xrayClientSecret,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(`Could not connect to Xray authentication: ${error.message}`);
  }

  if (!response.ok) {
    throw new Error(`Xray authentication failed with HTTP ${response.status}.`);
  }

  const tokenResponse = (await response.text()).trim();
  const token = tokenResponse.replace(/^"|"$/g, "");
  if (!token) {
    throw new Error("Xray authentication returned an invalid token response.");
  }

  return token;
}

async function requestXrayGraphql(query, variables, credentials, token) {
  const result = await requestJson(
    credentials.xrayGraphqlUrl,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    },
    "Xray GraphQL",
  );

  if (Array.isArray(result.errors) && result.errors.length > 0) {
    throw new Error(
      `Xray GraphQL query failed: ${result.errors
        .map((item) => item.message || "Unknown GraphQL error")
        .join("; ")}`,
    );
  }

  return result.data;
}

function getTestsCoveringRequirement(tests, storyKey) {
  return tests
    .filter((test) =>
      (test.coverableIssues?.results || []).some(
        (issue) => issue.jira?.key === storyKey,
      ),
    )
    .map((test) => ({
      key: test.jira?.key,
      issueType: "Test",
      relations: ["Xray requirement coverage"],
    }))
    .filter((test) => test.key);
}

async function fetchTestsCoveringRequirement(
  storyKey,
  projectKey,
  credentials,
  token,
) {
  const query = `
    query ProjectTests($jql: String!, $limit: Int!, $start: Int!) {
      getTests(jql: $jql, limit: $limit, start: $start) {
        total
        start
        results {
          jira(fields: ["key", "summary"])
          coverableIssues(limit: 100) {
            total
            results {
              jira(fields: ["key"])
            }
          }
        }
      }
    }
  `;
  const jql = `project = ${projectKey}`;
  const matchingTests = [];
  let start = 0;
  let total = 0;

  do {
    const data = await requestXrayGraphql(
      query,
      { jql, limit: MAX_TESTS_PER_QUERY, start },
      credentials,
      token,
    );
    const connection = data?.getTests;
    const results = connection?.results;

    if (!Array.isArray(results)) {
      throw new Error("Xray GraphQL returned no project Test results.");
    }

    total = Number(connection.total);
    if (!Number.isFinite(total)) {
      throw new Error("Xray GraphQL did not return the Test result count.");
    }

    const incompleteCoverage = results.find(
      (test) =>
        Number(test.coverableIssues?.total) >
        (test.coverableIssues?.results || []).length,
    );
    if (incompleteCoverage) {
      throw new Error(
        `Xray returned only part of the coverage relationships for ${incompleteCoverage.jira?.key || "a Test"}; refusing to produce an incomplete coverage report.`,
      );
    }

    matchingTests.push(...getTestsCoveringRequirement(results, storyKey));

    if (results.length === 0) {
      break;
    }
    start += results.length;
  } while (start < total);

  return matchingTests;
}

async function fetchXrayTests(testKeys, credentials, token) {
  const tests = [];

  for (
    let start = 0;
    start < testKeys.length;
    start += MAX_TESTS_PER_QUERY
  ) {
    const keyBatch = testKeys.slice(start, start + MAX_TESTS_PER_QUERY);
    const query = `
      query LinkedTests($jql: String!, $limit: Int!) {
        getTests(jql: $jql, limit: $limit) {
          total
          results {
            issueId
            jira(fields: ["key", "summary", "description", "labels"])
            testType {
              name
              kind
            }
            steps {
              id
              action
              data
              result
            }
          }
        }
      }
    `;
    const jql = `key in (${keyBatch.join(", ")})`;
    const data = await requestXrayGraphql(
      query,
      {
        jql,
        limit: Math.min(keyBatch.length, MAX_TESTS_PER_QUERY),
      },
      credentials,
      token,
    );
    const batchTests = data?.getTests?.results;

    if (!Array.isArray(batchTests)) {
      throw new Error("Xray GraphQL returned no Test details collection.");
    }
    tests.push(...batchTests);
  }

  return tests;
}

function escapeMarkdown(value) {
  return String(value || "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

function buildCoverageReport(story, scenarios, linkedTests) {
  const scenarioRows = scenarios.length
    ? scenarios
        .map(
          (scenario) =>
            `| ${scenario.id} | ${escapeMarkdown(scenario.name)} | To review |`,
        )
        .join("\n")
    : "| No scenario headings found | Review the approved plan format | To review |";

  const testsSection = linkedTests.length
    ? linkedTests
        .map((test) => {
          const issueKey = test.jira?.key || test.issueId || "Unknown key";
          const summary = test.jira?.summary || "No summary";
          const labels = Array.isArray(test.jira?.labels)
            ? test.jira.labels.join(", ")
            : "None";
          const linkRelations = Array.isArray(test.linkRelations)
            ? test.linkRelations.join(", ")
            : "Not returned";
          const steps = Array.isArray(test.steps) ? test.steps : [];
          const stepDetails = steps.length
            ? steps
                .map(
                  (step, index) =>
                    `${index + 1}. **Action:** ${extractText(step.action) || "Not provided"}\n` +
                    `   **Data:** ${extractText(step.data) || "Not provided"}\n` +
                    `   **Expected result:** ${extractText(step.result) || "Not provided"}`,
                )
                .join("\n")
            : "No manual steps returned. Check the Xray Test type and its details in Jira.";
          const description = extractText(test.jira?.description);

          return (
            `### ${issueKey} - ${summary}\n\n` +
            `- **Test type:** ${test.testType?.name || "Not returned"} (${test.testType?.kind || "kind not returned"})\n` +
            `- **Story link relation:** ${linkRelations}\n` +
            `- **Labels:** ${labels}\n` +
            `- **Description:** ${description || "Not provided"}\n\n` +
            `**Steps**\n\n${stepDetails}`
          );
        })
        .join("\n\n")
    : "No linked Xray Tests were found through Jira issue links or Xray requirement coverage.";

  const linkedTestKeys = new Set(
    linkedTests.map((test) => test.jira?.key).filter(Boolean),
  );
  const missingFromXray = [
    ...new Set(
      linkedTests
        .filter((test) => !test.jira?.key)
        .map((test) => test.issueId)
        .filter(Boolean),
    ),
  ];
  const expectedTestKeys = story.testReferences.map((test) => test.key);
  const unavailableKeys = expectedTestKeys.filter(
    (key) => !linkedTestKeys.has(key),
  );

  const lookupNotes = [
    `- Jira-linked Test issues found: ${story.jiraLinkedTestCount}`,
    `- Xray requirement coverage matches found: ${story.coverageTestCount}`,
    `- Unique Test candidates: ${story.testReferences.length}`,
    `- Xray Tests returned: ${linkedTests.length}`,
    unavailableKeys.length > 0
      ? `- Test issues without Xray Test details: ${unavailableKeys.join(", ")}`
      : "",
    missingFromXray.length > 0
      ? `- Xray results without a Jira key: ${missingFromXray.join(", ")}`
      : "",
  ].filter(Boolean);

  return (
    `# Xray Coverage Lookup: ${story.key}\n\n` +
    `**Story:** ${story.summary || "No summary"}\n\n` +
    `## Lookup results\n\n${lookupNotes.join("\n")}\n\n` +
    `This report is an evidence bundle, not an automatic coverage verdict. Compare Test steps and expected results with each scenario; do not mark coverage based on title similarity alone.\n\n` +
    `## Scenario review\n\n` +
    `| Scenario ID | Planned scenario | Coverage verdict |\n` +
    `|---|---|---|\n` +
    `${scenarioRows}\n\n` +
    `Use **Covered**, **Partial**, **Missing**, **Duplicate**, or **Unclear** after reviewing the evidence. Ask for human review when a match is ambiguous.\n\n` +
    `## Linked Xray Tests\n\n${testsSection}\n`
  );
}

async function run(storyKeyArgument, options = {}) {
  loadLocalEnvironment();
  const storyKey = validateIssueKey(storyKeyArgument || "");
  const credentials = getCredentials();
  const planPath = resolveWorkflowPath(
    options.planPath || `${storyKey}-plan.md`,
    PLAN_DIRECTORY,
    "Plan path",
  );
  const reportPath = resolveWorkflowPath(
    options.reportPath || `${storyKey}-xray-coverage.md`,
    REPORT_DIRECTORY,
    "Coverage report path",
  );

  if (!fs.existsSync(planPath)) {
    throw new Error(`Approved plan not found: ${planPath}`);
  }

  const planText = fs.readFileSync(planPath, "utf8");
  const scenarios = parsePlanScenarios(planText);
  if (scenarios.length === 0) {
    throw new Error(`No scenario headings found in plan: ${planPath}`);
  }

  const storyIssue = await fetchJiraIssue(storyKey, credentials);
  const linkedReferences = getLinkedIssueReferences(storyIssue);
  const linkedTestReferences = [];

  for (const reference of linkedReferences) {
    let issueType = reference.issueType;
    if (!issueType) {
      const linkedIssue = await fetchJiraIssue(reference.key, credentials);
      issueType = linkedIssue.fields.issuetype?.name || "";
    }

    if (issueType.toLowerCase() === "test") {
      linkedTestReferences.push(reference);
    }
  }

  const token = await authenticateXray(credentials);
  const coverageTestReferences = await fetchTestsCoveringRequirement(
    storyKey,
    storyKey.split("-")[0],
    credentials,
    token,
  );
  const testReferencesByKey = new Map();
  for (const reference of [
    ...linkedTestReferences,
    ...coverageTestReferences,
  ]) {
    const current = testReferencesByKey.get(reference.key) || {
      ...reference,
      relations: [],
    };
    for (const relation of reference.relations) {
      if (!current.relations.includes(relation)) {
        current.relations.push(relation);
      }
    }
    testReferencesByKey.set(reference.key, current);
  }

  const testReferences = [...testReferencesByKey.values()];
  const fetchedTests = await fetchXrayTests(
    testReferences.map((test) => validateIssueKey(test.key)),
    credentials,
    token,
  );
  const relationsByKey = new Map(
    testReferences.map((test) => [test.key, test.relations]),
  );
  const linkedTests = fetchedTests.map((test) => ({
    ...test,
    linkRelations: relationsByKey.get(test.jira?.key) || [],
  }));

  const report = buildCoverageReport(
    {
      key: storyIssue.key,
      summary: storyIssue.fields.summary,
      jiraLinkedTestCount: linkedTestReferences.length,
      coverageTestCount: coverageTestReferences.length,
      testReferences,
    },
    scenarios,
    linkedTests,
  );

  fs.mkdirSync(REPORT_DIRECTORY, { recursive: true });
  fs.writeFileSync(reportPath, report, "utf8");
  console.log(`Read-only Xray coverage report written to ${reportPath}`);
  console.log(
    `Scenarios: ${scenarios.length}; Jira-linked Tests: ${linkedTestReferences.length}; Xray coverage matches: ${coverageTestReferences.length}; Xray Test definitions returned: ${linkedTests.length}`,
  );
}

if (require.main === module) {
  try {
    const options = parseCliArguments(process.argv.slice(2));
    run(options.storyKey, options).catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  buildCoverageReport,
  extractText,
  getLinkedIssueReferences,
  getTestsCoveringRequirement,
  parseCliArguments,
  parsePlanScenarios,
  resolveWorkflowPath,
  validateIssueKey,
};
