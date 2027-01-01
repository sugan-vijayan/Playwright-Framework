#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

const DEFAULT_REPORT_DIRECTORY = path.resolve(
  __dirname,
  "../.ai-agents/workflow/reports",
);
const DEFAULT_PLAN_DIRECTORY = path.resolve(
  __dirname,
  "../.ai-agents/workflow/plans",
);
const DEFAULT_SPEC_DIRECTORY = path.resolve(__dirname, "../tests");
const DEFAULT_RESULTS_FILE = path.resolve(
  __dirname,
  "../test-results/report.json",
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

/** Rows with the verdict "Covered by <KEY>" or "Covered - <KEY> - evidence": the scenario repeats an existing Test. */
function parseCoveredScenarios(coverageText) {
  const rowPattern =
    /^\|\s*(\d+(?:\.\d+)*)\s*\|\s*(.*?)\s*\|\s*Covered\s*(?:by|-)\s*([A-Z][A-Z0-9_]*-\d+)\b[^|]*\|\s*$/gim;
  return [...coverageText.matchAll(rowPattern)].map((match) => ({
    scenarioId: match[1],
    name: match[2].trim(),
    testKey: match[3].toUpperCase(),
  }));
}

/** Reads "**Name:** value" with or without a leading "- ". */
function readPlanField(section, names) {
  const match = section.match(
    new RegExp(`^(?:-\\s*)?\\*\\*(?:${names}):\\*\\*[ \\t]*(.+)$`, "im"),
  );
  return match ? match[1].trim() : "";
}

function parsePlanScenarios(planText) {
  const headingPattern = /^####\s+(\d+(?:\.\d+)*)\s+(.+)$/gm;
  const headings = [...planText.matchAll(headingPattern)];
  const scenarios = [];

  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    const sectionStart = heading.index + heading[0].length;
    // Ends at the next heading of any level, so the plan's closing tables never reach a Jira Test.
    const section = planText
      .slice(sectionStart)
      .split(/^#{1,4}\s/m)[0]
      .trim();
    const tagMatch = readPlanField(section, "Tag").match(
      /@(smoke|regression)\b/i,
    );

    scenarios.push({
      id: heading[1],
      name: heading[2].trim(),
      tag: tagMatch ? tagMatch[1].toLowerCase() : "regression",
      criterion: readPlanField(section, "Acceptance criterion"),
      preconditions: readPlanField(section, "Preconditions"),
      expected: readPlanField(section, "Expected (?:outcome|result)"),
      section,
    });
  }

  return scenarios;
}

/**
 * Reads each spec's "// scenario: <ID>" comment and the title of the test below it.
 * The comment may name its story ("// scenario: <STORY_KEY> 1.1"). With storyKey set, tests of
 * other stories are ignored, because every story has its own scenario 1.1.
 * Returns a Map of scenario ID -> { title, file }. A scenario ID used twice is an error.
 */
function parseSpecScenarioTitles(specText, fileName = "spec", storyKey = "") {
  const pattern =
    /\/\/\s*scenario:\s*(?:([A-Z][A-Z0-9_]*-\d+)\s+)?(\d+(?:\.\d+)*)[^\n]*\n\s*test\(\s*(["'`])(.*?)\3/g;
  const scenarios = new Map();
  let match;

  while ((match = pattern.exec(specText)) !== null) {
    const [, commentStory, scenarioId, , title] = match;
    const belongsToStory = commentStory
      ? commentStory === storyKey
      : title.startsWith(`${storyKey} `);
    if (storyKey && !belongsToStory) continue;

    if (scenarios.has(scenarioId)) {
      throw new Error(`Scenario ${scenarioId} appears twice in ${fileName}. Each scenario needs one test.`);
    }
    scenarios.set(scenarioId, { title, file: fileName });
  }

  return scenarios;
}

function findSpecScenarioTitles(specDirectory, storyKey) {
  const scenarios = new Map();
  const specFiles = fs
    .readdirSync(specDirectory)
    .filter((name) => name.endsWith(".spec.ts"));

  for (const fileName of specFiles) {
    const text = fs.readFileSync(path.join(specDirectory, fileName), "utf8");
    for (const [scenarioId, entry] of parseSpecScenarioTitles(text, fileName, storyKey)) {
      if (scenarios.has(scenarioId)) {
        throw new Error(
          `Scenario ${scenarioId} appears in both ${scenarios.get(scenarioId).file} and ${fileName}. Each scenario needs one test.`,
        );
      }
      scenarios.set(scenarioId, entry);
    }
  }

  return scenarios;
}

/**
 * Xray summary = the spec title without the planning prefix.
 * "<STORY_KEY> [Scenario 1.1] - should show X" -> "should show X"
 */
function toXraySummary(title, storyKey, scenarioId) {
  const prefix = `${storyKey} [Scenario ${scenarioId}] - `;
  if (!title.startsWith(prefix)) {
    return null;
  }
  return title.slice(prefix.length).trim();
}

/** Scenario IDs already created on an earlier run: ID -> { testKey, summary }. */
function parseExistingKeys(reportText) {
  const keys = new Map();
  const linePattern = /^- (\d+(?:\.\d+)*): ([A-Z][A-Z0-9_]*-\d+) - (.*)$/gm;
  let match;

  while ((match = linePattern.exec(reportText)) !== null) {
    keys.set(match[1], { testKey: match[2], summary: match[3].trim() });
  }

  return keys;
}

/** Playwright JSON report -> Map of test title -> true only when every run of it passed. */
function readPassedTitles(report) {
  const results = new Map();
  const visit = (suite) => {
    for (const spec of suite.specs || []) {
      const tests = spec.tests || [];
      const passed =
        tests.length > 0 && tests.every((item) => item.status === "expected") &&
        tests.every((item) => item.expectedStatus !== "skipped" && item.expectedStatus !== "failed");
      results.set(spec.title, passed && results.get(spec.title) !== false);
    }
    for (const child of suite.suites || []) visit(child);
  };
  for (const suite of report.suites || []) visit(suite);
  return results;
}

/** Publishing needs a green run that is newer than the specs. */
function assertAllPassed(proposals, resultsFile, specDirectory) {
  if (!fs.existsSync(resultsFile)) {
    throw new Error("No test results found. Run the story's tests first.");
  }
  const reportTime = fs.statSync(resultsFile).mtimeMs;
  const passed = readPassedTitles(JSON.parse(fs.readFileSync(resultsFile, "utf8")));
  const problems = [];

  for (const { id, title, file } of proposals) {
    if (!passed.has(title)) problems.push(`${id}: not in the last run`);
    else if (!passed.get(title)) problems.push(`${id}: did not pass`);
    else if (fs.statSync(path.join(specDirectory, file)).mtimeMs > reportTime) {
      problems.push(`${id}: ${file} changed after the last run`);
    }
  }
  if (problems.length > 0) {
    throw new Error(
      `Nothing was uploaded. Every test must pass in the latest run:\n- ${problems.join("\n- ")}`,
    );
  }
}

/** Compares the issue read back from Jira with what was requested. Returns a list of problems. */
function findReadBackProblems(issue, { testKey, summary, storyKey }) {
  const fields = issue.fields || {};
  const linkedKeys = (fields.issuelinks || []).flatMap((link) =>
    [link.inwardIssue?.key, link.outwardIssue?.key].filter(Boolean),
  );
  const problems = [];
  if (issue.key !== testKey) problems.push(`Jira returned ${issue.key}`);
  if (fields.issuetype?.name !== "Test") {
    problems.push(`issue type is ${fields.issuetype?.name || "unknown"}, not Test`);
  }
  if ((fields.summary || "").trim() !== summary) problems.push("summary is different");
  if (!linkedKeys.includes(storyKey)) problems.push(`not linked to ${storyKey}`);
  return problems;
}

/** "<STORY_KEY> [Scenario 1.1] - should x" -> "<XRAY_KEY> - should x" */
function renameSpecTitle(specText, storyKey, scenarioId, testKey) {
  const prefix = `${storyKey} [Scenario ${scenarioId}] - `;
  const parts = specText.split(prefix);
  if (parts.length !== 2) {
    throw new Error(
      `Expected "${prefix}" exactly once in the spec, found it ${parts.length - 1} times.`,
    );
  }
  return parts.join(`${testKey} - `);
}

function buildTraceabilityComment(storyKey, entries, covered) {
  const cell = (value) => String(value || "-").replace(/\|/g, "/");
  const lines = [
    `Automated test coverage for ${storyKey}`,
    "",
    "||Scenario||Acceptance criterion||Type||Xray Test||Status||",
    ...entries.map(
      (entry) =>
        `|${entry.scenarioId} ${cell(entry.name)}|${cell(entry.criterion)}|${cell(entry.tag)}|${entry.testKey}|Automated|`,
    ),
    ...covered.map(
      (entry) =>
        `|${entry.scenarioId} ${cell(entry.name)}|-|-|${entry.testKey}|Already covered, not repeated|`,
    ),
  ];
  return lines.join("\n");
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
      summary: scenario.summary,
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

async function readBackIssue(jiraBaseUrl, testKey) {
  const response = await fetch(
    `${jiraBaseUrl}/rest/api/2/issue/${testKey}?fields=summary,issuetype,issuelinks`,
    { headers: { Authorization: getBasicAuthHeader() } },
  );
  if (!response.ok) {
    throw new Error(`Could not read ${testKey} back from Jira (${response.status}).`);
  }
  return response.json();
}

async function addStoryComment(jiraBaseUrl, storyKey, body) {
  const response = await fetch(
    `${jiraBaseUrl}/rest/api/2/issue/${storyKey}/comment`,
    {
      method: "POST",
      headers: {
        Authorization: getBasicAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `The Tests and spec titles are done, but the comment on ${storyKey} failed (${response.status}).`,
    );
  }
}

/** Writes the report. Keeps earlier entries so a re-run never loses a created key. */
function writeReport(reportFile, storyKey, projectKey, entries) {
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  const lines = [
    `# Xray Integration Report: ${storyKey}`,
    "",
    `- Parent story: ${storyKey}`,
    `- Project: ${projectKey}`,
    `- Tests in report: ${entries.length}`,
    "",
    "## Scenario keys",
    "",
    ...entries.map(
      ({ scenarioId, testKey, summary }) =>
        `- ${scenarioId}: ${testKey} - ${summary}`,
    ),
    "",
  ];
  fs.writeFileSync(reportFile, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
  loadLocalEnvironment(); // first, so keys set only in .env.local are also read below
  const args = process.argv.slice(2).filter((value) => !value.startsWith("--"));
  // --publish = create + read back from Jira + rename spec titles + comment on the story.
  const publish = process.argv.includes("--publish");
  const dryRun = process.argv.includes("--dry-run");
  const create = !dryRun && (publish || process.argv.includes("--create"));
  const rawStoryKey = args[0] || process.env.XRAY_STORY_KEY;
  if (!rawStoryKey) {
    throw new Error(
      "Pass the story key, for example: npm run xray:create -- <STORY_KEY> --create",
    );
  }
  const storyKey = validateIssueKey(rawStoryKey);
  const projectKey =
    process.env.XRAY_PROJECT_KEY || storyKey.split("-")[0];

  const planFile =
    process.env.XRAY_PLAN_FILE ||
    path.join(DEFAULT_PLAN_DIRECTORY, `${storyKey}-plan.md`);
  const coverageFile =
    process.env.XRAY_COVERAGE_FILE ||
    path.join(DEFAULT_REPORT_DIRECTORY, `${storyKey}-xray-coverage.md`);
  const specDirectory =
    process.env.XRAY_SPEC_DIRECTORY || DEFAULT_SPEC_DIRECTORY;
  const reportFile = path.join(DEFAULT_REPORT_DIRECTORY, `${storyKey}-xray.md`);

  if (!fs.existsSync(planFile)) {
    throw new Error(`Approved plan not found: ${planFile}`);
  }
  if (!fs.existsSync(coverageFile)) {
    throw new Error(`Reviewed coverage report not found: ${coverageFile}`);
  }

  const coverageText = fs.readFileSync(coverageFile, "utf8");
  const missing = parseMissingScenarios(coverageText);
  const covered = parseCoveredScenarios(coverageText);
  if (missing.size === 0) {
    console.log("No Missing scenarios found. No Test cases will be created.");
    return;
  }

  const specScenarios = findSpecScenarioTitles(specDirectory, storyKey);
  const existingKeys = fs.existsSync(reportFile)
    ? parseExistingKeys(fs.readFileSync(reportFile, "utf8"))
    : new Map();
  const planScenarios = parsePlanScenarios(fs.readFileSync(planFile, "utf8"));

  const proposals = [];
  const alreadyCreated = [];

  for (const scenario of planScenarios) {
    if (!missing.has(scenario.id)) continue;

    const spec = specScenarios.get(scenario.id);
    const details = {
      name: scenario.name,
      tag: scenario.tag,
      criterion: scenario.criterion,
      file: spec?.file,
      needsRename: Boolean(
        spec && toXraySummary(spec.title, storyKey, scenario.id) !== null,
      ),
    };

    if (existingKeys.has(scenario.id)) {
      const { testKey, summary } = existingKeys.get(scenario.id);
      alreadyCreated.push({ scenarioId: scenario.id, testKey, summary, ...details });
      continue;
    }

    if (!spec) {
      throw new Error(
        `No spec test for ${storyKey} has "// scenario: ${storyKey} ${scenario.id}". Generate the spec before creating Xray Tests.`,
      );
    }

    const summary = toXraySummary(spec.title, storyKey, scenario.id);
    if (summary === null) {
      throw new Error(
        `Title for scenario ${scenario.id} must start with "${storyKey} [Scenario ${scenario.id}] - ": "${spec.title}".`,
      );
    }

    proposals.push({
      ...scenario,
      ...details,
      title: spec.title,
      projectKey,
      storyKey,
      summary,
    });
  }

  if (alreadyCreated.length > 0) {
    console.log("Already created on an earlier run (apply the title rename if not done yet):");
    for (const { scenarioId, testKey } of alreadyCreated) {
      console.log(`- ${scenarioId}: ${testKey}`);
    }
  }

  const pendingRenames = publish
    ? alreadyCreated.filter((entry) => entry.needsRename)
    : [];
  if (proposals.length === 0 && pendingRenames.length === 0) {
    console.log("No new Test cases to create.");
    return;
  }

  if (publish) assertAllPassed(proposals, DEFAULT_RESULTS_FILE, specDirectory);

  if (proposals.length > 0) {
    console.log(`Proposed Xray Test cases for ${storyKey}:`);
  }
  for (const scenario of proposals) {
    console.log(`- ${scenario.id}: ${scenario.summary} [${scenario.tag}]`);
  }
  if (publish) {
    for (const entry of covered) {
      console.log(`- ${entry.scenarioId}: already covered by ${entry.testKey}, not created`);
    }
    console.log(
      `Then: read each key back from Jira, put it in the spec title, and add a coverage comment to ${storyKey}.`,
    );
  }

  if (!create) {
    console.log(
      `Dry run complete. Re-run with ${publish ? "xray:publish" : "--create"} to create and link these Tests.`,
    );
    return;
  }

  const jiraBaseUrl = process.env.JIRA_BASE_URL;
  if (!jiraBaseUrl) {
    throw new Error(
      "Set JIRA_BASE_URL before linking created Tests.",
    );
  }

  const entries = [...alreadyCreated];
  const normalizedJiraBaseUrl = jiraBaseUrl.replace(/\/+$/, "");

  for (const scenario of proposals) {
    const result = await createTest(
      buildTestDefinition(scenario),
      normalizedJiraBaseUrl,
    );
    const testKey = extractReturnedKey(result, projectKey);
    entries.push({
      scenarioId: scenario.id,
      testKey,
      summary: scenario.summary,
      name: scenario.name,
      tag: scenario.tag,
      criterion: scenario.criterion,
      file: scenario.file,
      needsRename: scenario.needsRename,
    });
    // Write the key before linking, so a link failure never loses the key.
    writeReport(reportFile, storyKey, projectKey, entries);

    try {
      await linkTestToStory(normalizedJiraBaseUrl, testKey, storyKey);
    } catch (error) {
      throw new Error(
        `${error.message} Test ${testKey} was created and recorded in ${reportFile}, but linking may be incomplete.`,
      );
    }

    console.log(`Created and linked ${testKey}: ${scenario.summary}`);
  }

  if (publish) {
    for (const entry of entries.filter((item) => item.needsRename)) {
      const expected = { ...entry, storyKey };
      let problems = findReadBackProblems(
        await readBackIssue(normalizedJiraBaseUrl, entry.testKey),
        expected,
      );
      // An earlier run may have stopped between creating and linking.
      if (problems.length === 1 && problems[0] === `not linked to ${storyKey}`) {
        await linkTestToStory(normalizedJiraBaseUrl, entry.testKey, storyKey);
        problems = findReadBackProblems(
          await readBackIssue(normalizedJiraBaseUrl, entry.testKey),
          expected,
        );
      }
      if (problems.length > 0) {
        throw new Error(
          `${entry.testKey} was not confirmed in Jira (${problems.join("; ")}). The title of scenario ${entry.scenarioId} was not changed.`,
        );
      }

      const specFile = path.join(specDirectory, entry.file);
      fs.writeFileSync(
        specFile,
        renameSpecTitle(
          fs.readFileSync(specFile, "utf8"),
          storyKey,
          entry.scenarioId,
          entry.testKey,
        ),
        "utf8",
      );
      console.log(`Confirmed ${entry.testKey} in Jira and updated ${entry.file} (scenario ${entry.scenarioId})`);
    }

    await addStoryComment(
      normalizedJiraBaseUrl,
      storyKey,
      buildTraceabilityComment(storyKey, entries, covered),
    );
    console.log(`Done. Coverage comment added to ${storyKey}. Keys are in ${reportFile}.`);
    return;
  }

  console.log(
    `Done. Keys are in ${reportFile}. Next: approve the title rename so each test starts with its key.`,
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  main,
  parseCoveredScenarios,
  readPassedTitles,
  findReadBackProblems,
  renameSpecTitle,
  buildTraceabilityComment,
  parseMissingScenarios,
  parsePlanScenarios,
  parseSpecScenarioTitles,
  parseExistingKeys,
  toXraySummary,
  buildTestDefinition,
  validateReturnedKey,
  extractReturnedKey,
  collectKeyCandidates,
  createTest,
};
