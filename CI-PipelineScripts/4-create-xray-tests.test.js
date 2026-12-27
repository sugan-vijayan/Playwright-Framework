// Keys in this file (PTR-1 story, PTR-45 to PTR-149) are sample data. ABC-146 and PTR-ABC are deliberately invalid to test rejection.
const assert = require("node:assert/strict");
const test = require("node:test");

const {
  parseMissingScenarios,
  parsePlanScenarios,
  parseSpecScenarioTitles,
  parseExistingKeys,
  toXraySummary,
  buildTestDefinition,
  validateReturnedKey,
  extractReturnedKey,
} = require("./4-create-xray-tests");

test("reads scenario titles from spec comments", () => {
  const spec = [
    "// scenario: 1.1",
    'test("PTR-1 [Scenario 1.1] - should show the dashboard when a valid user logs in", { tag: "@smoke" }, async () => {});',
    "// scenario: 1.2",
    "test('PTR-1 [Scenario 1.2] - should open the leave list when Leave is clicked', async () => {});",
  ].join("\n");

  const scenarios = parseSpecScenarioTitles(spec, "PTR-1.spec.ts");

  assert.equal(
    scenarios.get("1.1").title,
    "PTR-1 [Scenario 1.1] - should show the dashboard when a valid user logs in",
  );
  assert.equal(scenarios.get("1.2").title, "PTR-1 [Scenario 1.2] - should open the leave list when Leave is clicked");
});

test("rejects a scenario ID used twice in one spec", () => {
  const spec = [
    "// scenario: 1.1",
    'test("PTR-1 [Scenario 1.1] - should a when b", async () => {});',
    "// scenario: 1.1",
    'test("PTR-1 [Scenario 1.1] - should c when d", async () => {});',
  ].join("\n");

  assert.throws(() => parseSpecScenarioTitles(spec, "x.spec.ts"), /appears twice/);
});

test("removes the planning prefix to make the Xray summary", () => {
  assert.equal(
    toXraySummary("PTR-1 [Scenario 1.1] - should show the dashboard when a valid user logs in", "PTR-1", "1.1"),
    "should show the dashboard when a valid user logs in",
  );
  assert.equal(toXraySummary("PTR-1 [Scenario 2.1] - should x", "PTR-1", "1.1"), null);
});

test("reads keys already created on an earlier run", () => {
  const report = [
    "# Xray Integration Report: PTR-1",
    "",
    "## Scenario keys",
    "",
    "- 1.1: PTR-45 - should show the dashboard when a valid user logs in",
    "- 1.2: PTR-46 - should open the leave list",
  ].join("\n");

  const keys = parseExistingKeys(report);

  assert.deepEqual(keys.get("1.1"), {
    testKey: "PTR-45",
    summary: "should show the dashboard when a valid user logs in",
  });
  assert.equal(keys.get("1.2").testKey, "PTR-46");
});

test("parses Missing scenario rows", () => {
  const report =
    "| 1.1 | Navigate | Missing |\n" +
    "| 2.1 | Loaded state | Missing - no steps |";

  const missing = parseMissingScenarios(report);

  assert.equal(missing.get("1.1"), "Navigate");
  assert.equal(missing.get("2.1"), "Loaded state");
});

test("rejects unresolved coverage", () => {
  assert.throws(
    () => parseMissingScenarios("| 1.1 | Navigate | Partial |"),
    /Resolve it/,
  );
  assert.throws(
    () => parseMissingScenarios("| 1.1 | Navigate | Duplicate |"),
    /Resolve it/,
  );
});

test("parses scenario plan IDs and tags", () => {
  const plan = `
#### 1.1 Navigate from Dashboard
- **Tag:** @smoke
- **Preconditions:** Dashboard is open.
- **Steps:**
  1. Click Leave.
- **Expected outcome:** Leave page is visible.
`;

  const scenarios = parsePlanScenarios(plan);

  assert.equal(scenarios[0].id, "1.1");
  assert.equal(scenarios[0].tag, "smoke");
  assert.equal(scenarios[0].name, "Navigate from Dashboard");
  assert.match(scenarios[0].section, /Click Leave/);
});

test("builds an Xray Test definition", () => {
  const definition = buildTestDefinition({
    projectKey: "PTR",
    storyKey: "PTR-1",
    id: "1.1",
    summary: "should show the dashboard when a valid user logs in",
    name: "Navigate from Dashboard",
    tag: "smoke",
    preconditions: "Dashboard is open.",
    section: "1. Click Leave.",
    expected: "Leave page is visible.",
  });

  assert.deepEqual(definition.fields.project, { key: "PTR" });
  assert.equal(definition.fields.summary, "should show the dashboard when a valid user logs in");
  assert.equal(definition.fields.issuetype.name, "Test");
  assert.deepEqual(definition.fields.labels, ["smoke"]);
  assert.match(definition.fields.description, /Story: PTR-1/);
  assert.match(definition.fields.description, /Scenario: 1\.1/);
});

test("accepts only returned keys in the requested project", () => {
  assert.equal(validateReturnedKey("PTR-145", "PTR"), "PTR-145");
  assert.equal(validateReturnedKey("ptr-146", "PTR"), "PTR-146");
  assert.throws(
    () => validateReturnedKey("ABC-146", "PTR"),
    /project PTR/,
  );
});

test("extracts supported Xray response key shapes", () => {
  assert.equal(extractReturnedKey({ key: "PTR-147" }, "PTR"), "PTR-147");
  assert.equal(
    extractReturnedKey({ issues: [{ key: "PTR-148" }] }, "PTR"),
    "PTR-148",
  );
  assert.equal(extractReturnedKey("PTR-149", "PTR"), "PTR-149");
  assert.throws(
    () => extractReturnedKey({ key: "PTR-ABC" }, "PTR"),
    /did not contain/,
  );
});
