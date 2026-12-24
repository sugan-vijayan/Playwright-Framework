#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

const DEFAULT_XRAY_BASE_URL = "https://xray.cloud.getxray.app";
const DEFAULT_MAPPING_FILE = path.resolve(
  __dirname,
  "../.ai-agents/workflow/xray-test-mappings.json",
);
const DEFAULT_REPORT_DIRECTORY = path.resolve(
  __dirname,
  "../.ai-agents/workflow/reports",
);
const DEFAULT_PLAN_DIRECTORY = path.resolve(
  __dirname,
  "../.ai-agents/workflow/plans",
);

function loadLocalEnvironment() {
  const envPath = path.resolve(
    __dirname,
    "../environmentConfig/.env.local",
  );
  if (!fs.existsSync(envPath)) {
    return;
  }

  const result = dotenv.config({ path: envPath, quiet: true });
  if (result.error) {
    throw new Error(`Could not load local environment: ${result.error.message}`);
  }
}

function validateIssueKey(issueKey) {
  if (!/^[A-Z][A-Z0-9_]*-\d+$/i.test(issueKey)) {
    throw new Error(`Invalid Jira/Xray issue key: "${issueKey}"`);
  }
  return issueKey.toUpperCase();
}

function parseMissingScenarios(coverageText) {
  const missing = new Map();
  const rowPattern =
    /^\|\s*(\d+(?:\.\d+)*)\s*\|\s*(.*?)\s*\|\s*([^|]*?)\s*\|$/gm;
  let match;

  while ((match = rowPattern.exec(coverageText)) !== null) {
    const scenarioId = match[1];
    const scenarioName = match[2].trim();
    const verdict = match[3].trim();

    if (/^Missing(?:\s*-.*)?$/i.test(verdict)) {
      missing.set(scenarioId, scenarioName);
      continue;
    }

    if (/^(Partial|Duplicate|Unclear|To review)$/i.test(verdict)) {
      throw new Error(
        `Coverage scenario ${scenarioId} is ${verdict}. Resolve it before creating Tests.`,
      );
    }
  }

  return missing;
}

function parsePlanScenarios(planText) {
  const headingPattern = /^####\s+(\d+(?:\.\d+)*)\s+(.+)$/gm;
  const headings = [...planText.matchAll(headingPattern)];
  const scenarios = [];

  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    const nextHeading = headings[index + 1];
    const sectionStart = heading.index + heading[0].length;
    const sectionEnd = nextHeading ? nextHeading.index : planText.length;
    const section = planText
      .slice(sectionStart, sectionEnd)
      .trim();
    const tagMatch = section.match(
      /^-\s*\*\*Tag:\*\*\s*(\@(?:smoke|regression))/m,
    );
    const preconditionsMatch = section.match(
      /^-\s*\*\*Preconditions:\*\*\s*(.+)$/m,
    );
    const expectedMatch = section.match(
      /^-\s*\*\*Expected outcome:\*\*\s*(.+)$/m,
    );

    scenarios.push({
      id: heading[1],
      name: heading[2].trim(),
      tag: tagMatch ? tagMatch[1].slice(1) : "regression",
      preconditions: preconditionsMatch
        ? preconditionsMatch[1].trim()
        : "",
      expected: expectedMatch ? expectedMatch[1].trim() : "",
      section,
    });
  }

  return scenarios;
}

function loadJsonObject(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  let value;
  try {
    value = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`Could not parse mapping file ${filePath}: ${error.message}`);
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Mapping file must contain a JSON object: ${filePath}`);
  }
  return value;
}

function buildTestDefinition(scenario) {
  const description = [
    `Story: ${scenario.storyKey}`,
    `Scenario: ${scenario.id}`,
    "",
    "Preconditions:",
    scenario.preconditions || "As defined in the approved test plan.",
    "",
    "Test steps and expected results:",
    scenario.section,
    "",
    "Expected outcome:",
    scenario.expected || "The approved scenario outcome is verified.",
  ].join("\n");

  return {
    fields: {
      project: { key: scenario.projectKey },
      summary: scenario.name,
      issuetype: { name: "Test" },
      description,
      labels: [scenario.tag],
    },
  };
}

function validateReturnedKey(key, projectKey) {
  if (typeof key !== "string") {
    throw new Error(`Xray returned an invalid Test key: ${key}`);
  }
  const validated = validateIssueKey(key);
  if (
    validated
      .split("-")[0]
      .toUpperCase() !== projectKey.toUpperCase()
  ) {
    throw new Error(
      `Xray returned ${validated}, but project ${projectKey} was requested.`,
    );
  }
  return validated;
}

function collectKeyCandidates(value, candidates = []) {
  if (!value) return candidates;
  if (typeof value === "string") {
    candidates.push(value);
    return candidates;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectKeyCandidates(item, candidates);
    return candidates;
  }
  if (typeof value === "object") {
    for (const name of ["key", "testKey", "issueKey"]) {
      if (typeof value[name] === "string") candidates.push(value[name]);
    }
    for (const name of ["issue", "test", "issues", "tests", "result", "data"]) {
      if (value[name] !== undefined) {
        collectKeyCandidates(value[name], candidates);
      }
    }
  }
  return candidates;
}

function extractReturnedKey(result, projectKey) {
  for (const candidate of collectKeyCandidates(result)) {
    try {
      return validateReturnedKey(candidate, projectKey);
    } catch {
      // Continue checking supported response fields.
    }
  }
  throw new Error(
    `Xray Test creation response did not contain a valid ${projectKey}-number key.`,
  );
}

async function createTest(definition, jiraBaseUrl) {
  const createUrl = `${jiraBaseUrl}/rest/api/2/issue`;
  const response = await fetch(createUrl, {
    method: "POST",
    headers: {
      Authorization: getBasicAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(definition),
  });

  if (!response.ok) {
    const responseText = await response.text();
    throw new Error(
      `Jira Test issue creation failed (${response.status}) at ${createUrl}: ${responseText || "No response body"}`,
    );
  }

  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return text;
  }
}

function getBasicAuthHeader() {
  const email = process.env.JIRA_USER_EMAIL;
  const token = process.env.JIRA_API_TOKEN;
  if (!email || !token) {
    throw new Error(
      "Set JIRA_USER_EMAIL and JIRA_API_TOKEN before linking Tests.",
    );
  }
  return `Basic ${Buffer.from(`${email}:${token}`, "utf8").toString("base64")}`;
}

async function findTestLinkType(jiraBaseUrl) {
  const response = await fetch(
    `${jiraBaseUrl}/rest/api/2/issueLinkType`,
    { headers: { Authorization: getBasicAuthHeader() } },
  );
  if (!response.ok) {
    throw new Error(
      `Could not retrieve Jira issue-link types (${response.status}).`,
    );
  }

  const data = await response.json();
  const linkTypes = Array.isArray(data.issueLinkTypes)
    ? data.issueLinkTypes
    : [];
  return linkTypes.find((type) => {
    const text =
      `${type.name || ""} ${type.inward || ""} ${type.outward || ""}`.toLowerCase();
    return (
      text.includes("test") ||
      text.includes("requirement") ||
      text.includes("cover")
    );
  });
}

async function linkTestToStory(jiraBaseUrl, testKey, storyKey) {
  const linkType = await findTestLinkType(jiraBaseUrl);
  if (!linkType) {
    throw new Error(
      "No Jira/Xray Test or requirement issue-link type was found.",
    );
  }

  const response = await fetch(`${jiraBaseUrl}/rest/api/2/issueLink`, {
    method: "POST",
    headers: {
      Authorization: getBasicAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: { id: linkType.id },
      outwardIssue: { key: storyKey },
      inwardIssue: { key: testKey },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Could not link ${testKey} to ${storyKey} (${response.status}).`,
    );
  }
}

function writeJsonAtomically(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  fs.renameSync(temporaryPath, filePath);
}

function writeReport(reportFile, storyKey, projectKey, proposals, created) {
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  const lines = [
    `# Xray Integration Report: ${storyKey}`,
    "",
    `- Parent story: ${storyKey}`,
    `- Project: ${projectKey}`,
    `- Missing scenarios proposed: ${proposals.length}`,
    `- Tests created: ${created.length}`,
    "",
    "## Scenario mappings",
    "",
    ...created.map(
      ({ scenario, testKey }) =>
        `- ${scenario.id}: ${testKey} - ${scenario.name}`,
    ),
    "",
  ];
  fs.writeFileSync(reportFile, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
  const args = process.argv.slice(2).filter((value) => !value.startsWith("--"));
  const create = process.argv.includes("--create");
  const storyKey = validateIssueKey(
    args[0] || process.env.XRAY_STORY_KEY || "PTR-30",
  );
  const projectKey =
    process.env.XRAY_PROJECT_KEY || storyKey.split("-")[0];

  loadLocalEnvironment();

  const planFile =
    process.env.XRAY_PLAN_FILE ||
    path.join(DEFAULT_PLAN_DIRECTORY, `${storyKey}-plan.md`);
  const coverageFile =
    process.env.XRAY_COVERAGE_FILE ||
    path.join(DEFAULT_REPORT_DIRECTORY, `${storyKey}-xray-coverage.md`);
  const mappingFile =
    process.env.XRAY_TEST_MAPPING_FILE || DEFAULT_MAPPING_FILE;

  if (!fs.existsSync(planFile)) {
    throw new Error(`Approved plan not found: ${planFile}`);
  }
  if (!fs.existsSync(coverageFile)) {
    throw new Error(`Reviewed coverage report not found: ${coverageFile}`);
  }

  const missing = parseMissingScenarios(
    fs.readFileSync(coverageFile, "utf8"),
  );
  if (missing.size === 0) {
    console.log("No Missing scenarios found. No Test cases will be created.");
    return;
  }

  const planScenarios = parsePlanScenarios(
    fs.readFileSync(planFile, "utf8"),
  );
  const mappings = loadJsonObject(mappingFile);
  const storyMappings = { ...(mappings[storyKey] || {}) };

  const proposals = planScenarios
    .filter((scenario) => missing.has(scenario.id))
    .filter((scenario) => !storyMappings[scenario.id])
    .map((scenario) => ({
      ...scenario,
      projectKey,
      storyKey,
    }));

  if (proposals.length === 0) {
    console.log(
      "Every Missing scenario is already mapped. No Test cases will be created.",
    );
    return;
  }

  console.log(`Proposed Xray Test cases for ${storyKey}:`);
  for (const scenario of proposals) {
    console.log(
      `- ${scenario.id}: ${scenario.name} [${scenario.tag}]`,
    );
  }

  if (!create) {
    console.log(
      "Dry run complete. Re-run with --create to create and link these Tests.",
    );
    return;
  }

  const jiraBaseUrl = process.env.JIRA_BASE_URL;
  if (!jiraBaseUrl) {
    throw new Error(
      "Set JIRA_BASE_URL before linking created Tests.",
    );
  }

  const created = [];
  const normalizedJiraBaseUrl = jiraBaseUrl.replace(/\/+$/, "");

  for (const scenario of proposals) {
    const result = await createTest(
      buildTestDefinition(scenario),
      normalizedJiraBaseUrl,
    );
    const testKey = extractReturnedKey(result, projectKey);

    storyMappings[scenario.id] = testKey;
    mappings[storyKey] = storyMappings;
    writeJsonAtomically(mappingFile, mappings);

    try {
      await linkTestToStory(normalizedJiraBaseUrl, testKey, storyKey);
    } catch (error) {
      writeReport(
        path.join(
          DEFAULT_REPORT_DIRECTORY,
          `${storyKey}-xray.md`,
        ),
        storyKey,
        projectKey,
        proposals,
        [...created, { scenario, testKey }],
      );
      throw new Error(
        `${error.message} Test ${testKey} was created and mapped but linking may be incomplete.`,
      );
    }

    created.push({ scenario, testKey });
    console.log(`Created and linked ${testKey}: ${scenario.name}`);
  }

  writeReport(
    path.join(DEFAULT_REPORT_DIRECTORY, `${storyKey}-xray.md`),
    storyKey,
    projectKey,
    proposals,
    created,
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  parseMissingScenarios,
  parsePlanScenarios,
  buildTestDefinition,
  validateReturnedKey,
  extractReturnedKey,
  collectKeyCandidates,
  createTest,
};
