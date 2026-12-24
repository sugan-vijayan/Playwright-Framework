const assert = require("node:assert/strict");
const test = require("node:test");

const {
  parseMissingScenarios,
  parsePlanScenarios,
  buildTestDefinition,
  validateReturnedKey,
  extractReturnedKey,
} = require("./4-create-xray-tests");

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
    storyKey: "PTR-30",
    id: "1.1",
    name: "Navigate from Dashboard",
    tag: "smoke",
    preconditions: "Dashboard is open.",
    section: "1. Click Leave.",
    expected: "Leave page is visible.",
  });

  assert.deepEqual(definition.fields.project, { key: "PTR" });
  assert.equal(definition.fields.issuetype.name, "Test");
  assert.deepEqual(definition.fields.labels, ["smoke"]);
  assert.match(definition.fields.description, /Story: PTR-30/);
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
