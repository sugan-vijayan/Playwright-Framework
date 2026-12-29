// Sample story keys below (EXAMPLE-1) are test fixtures only.
// The fetcher reads the real story key from the command line and never uses these values.
// Xray Test keys PTR-29, PTR-37 and PTR-38 below are also sample data, not real Tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildCoverageReport,
  extractText,
  getLinkedIssueReferences,
  getOtherProjectTests,
  getTestsCoveringRequirement,
  parsePlanScenarios,
  validateIssueKey,
} = require("./jira-coverage-fetcher");

test("validateIssueKey accepts Jira keys and rejects unsafe values", () => {
  assert.equal(validateIssueKey("example-1"), "EXAMPLE-1");
  assert.throws(() => validateIssueKey("../EXAMPLE-1"));
});

test("getLinkedIssueReferences collects inward and outward Test links", () => {
  const references = getLinkedIssueReferences({
    key: "EXAMPLE-1",
    fields: {
      issuelinks: [
        {
          type: { inward: "is tested by", outward: "tests" },
          outwardIssue: {
            key: "PTR-37",
            fields: { issuetype: { name: "Test" } },
          },
        },
        {
          type: { inward: "is tested by", outward: "tests" },
          inwardIssue: {
            key: "PTR-38",
            fields: { issuetype: { name: "Test" } },
          },
        },
      ],
    },
  });

  assert.deepEqual(references, [
    {
      key: "PTR-37",
      issueType: "Test",
      relations: ["tests"],
    },
    {
      key: "PTR-38",
      issueType: "Test",
      relations: ["is tested by"],
    },
  ]);
});

test("extractText converts Jira ADF paragraphs to readable text", () => {
  const text = extractText({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Open the leave page." }],
      },
      {
        type: "paragraph",
        content: [{ type: "text", text: "Verify the heading." }],
      },
    ],
  });

  assert.equal(text, "Open the leave page.\nVerify the heading.");
});

test("parsePlanScenarios reads stable scenario IDs and names", () => {
  const scenarios = parsePlanScenarios(
    "#### 1.1 Navigate to Leave\n#### 3.2 Verify records\n",
  );

  assert.deepEqual(scenarios, [
    { id: "1.1", name: "Navigate to Leave" },
    { id: "3.2", name: "Verify records" },
  ]);
});

test("getTestsCoveringRequirement matches the Xray coverage relationship", () => {
  const matches = getTestsCoveringRequirement(
    [
      {
        jira: { key: "PTR-37" },
        coverableIssues: {
          results: [{ jira: { key: "EXAMPLE-1" } }],
        },
      },
      {
        jira: { key: "PTR-38" },
        coverableIssues: {
          results: [{ jira: { key: "PTR-29" } }],
        },
      },
    ],
    "EXAMPLE-1",
  );

  assert.deepEqual(matches, [
    {
      key: "PTR-37",
      issueType: "Test",
      relations: ["Xray requirement coverage"],
    },
  ]);
});

test("coverage report leaves verdicts for review and includes Xray steps", () => {
  const report = buildCoverageReport(
    {
      key: "EXAMPLE-1",
      summary: "My Leave",
      jiraLinkedTestCount: 0,
      coverageTestCount: 1,
      testReferences: [{ key: "PTR-37" }],
    },
    [{ id: "1.1", name: "Navigate to Leave" }],
    [
      {
        issueId: "123",
        jira: { key: "PTR-37", summary: "Open My Leave" },
        testType: { name: "Manual", kind: "Steps" },
        linkRelations: ["tests"],
        steps: [
          {
            action: "Open My Leave",
            data: "",
            result: "My Leave List is visible",
          },
        ],
      },
    ],
  );

  assert.match(report, /\| 1\.1 \| Navigate to Leave \| To review \|/);
  assert.match(report, /PTR-37 - Open My Leave/);
  assert.match(report, /My Leave List is visible/);
});

test("coverage report also lists Tests that belong to other stories", () => {
  const otherTests = getOtherProjectTests(
    [
      { jira: { key: "PTR-37", summary: "Linked" } },
      { jira: { key: "PTR-38", summary: "Rejects | bad password" }, coverableIssues: { results: [{ jira: { key: "PTR-29" } }] } },
    ],
    new Set(["PTR-37"]),
  );
  assert.deepEqual(otherTests, [{ key: "PTR-38", summary: "Rejects | bad password", stories: ["PTR-29"] }]);

  const report = buildCoverageReport(
    { key: "EXAMPLE-1", jiraLinkedTestCount: 0, coverageTestCount: 0, testReferences: [] },
    [{ id: "1.1", name: "Login" }],
    [],
    otherTests,
  );
  assert.match(report, /\| PTR-38 \| Rejects \\\| bad password \| PTR-29 \|/);
});
