const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildCoverageReport,
  extractText,
  getLinkedIssueReferences,
  getTestsCoveringRequirement,
  parsePlanScenarios,
  validateIssueKey,
} = require("./jira-coverage-fetcher");

test("validateIssueKey accepts Jira keys and rejects unsafe values", () => {
  assert.equal(validateIssueKey("ptr-30"), "PTR-30");
  assert.throws(() => validateIssueKey("../PTR-30"));
});

test("getLinkedIssueReferences collects inward and outward Test links", () => {
  const references = getLinkedIssueReferences({
    key: "PTR-30",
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
          results: [{ jira: { key: "PTR-30" } }],
        },
      },
      {
        jira: { key: "PTR-38" },
        coverableIssues: {
          results: [{ jira: { key: "PTR-29" } }],
        },
      },
    ],
    "PTR-30",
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
      key: "PTR-30",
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
