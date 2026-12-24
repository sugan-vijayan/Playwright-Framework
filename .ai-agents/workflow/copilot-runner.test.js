const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  askForCoverageReview,
  askYesNo,
  askChoice,
  assertNonProductionTarget,
  createInitialState,
  createPermissionHandler,
  createSerializedPermissionHandler,
  createRuntimeEnvironment,
  getRunArtifactPaths,
  isAllowedTargetUrl,
  isAllowedWritePath,
  isNotReadyForPlanning,
  isSensitivePath,
  makeStagePrompt,
  parseAgentProfile,
  persistStageOutput,
  redirectProfileOutputPath,
  updateStage,
  validateEnvironment,
  validateStageOutput,
  validateStoryKey,
} = require("./copilot-runner");

const repositoryRoot = path.resolve(__dirname, "../..");

test("coverage review fails closed when approval is unavailable or interrupted", async () => {
  const prompt = "Review coverage";
  assert.equal(await askForCoverageReview(null, prompt), false);
  assert.equal(
    await askForCoverageReview({
      closed: false,
      question: async () => "y",
    }, prompt),
    true,
  );
  assert.equal(
    await askForCoverageReview({
      closed: false,
      question: async () => {
        const error = new Error("Aborted with Ctrl+C");
        error.code = "ABORT_ERR";
        throw error;
      },
    }, prompt),
    false,
  );
});

test("yes/no and choice prompts fail closed without an interactive terminal", async () => {
  assert.equal(await askYesNo(null, "Approve the change?"), false);
  assert.equal(await askYesNo(null, "Approve the change?", true), true);
  await assert.rejects(
    askChoice(null, "Choose layout", ["One file", "Split files"]),
    /without an interactive terminal/,
  );
  assert.equal(
    await askChoice(null, "Choose layout", ["One file", "Split files"], true),
    "One file",
  );
});

test("validates Jira keys and rejects malformed input", () => {
  assert.equal(validateStoryKey("PTR-30"), "PTR-30");
  assert.throws(() => validateStoryKey("../PTR-30"), /Jira story key/);
});

test("allows only non-production environment labels", () => {
  assert.equal(validateEnvironment("qaGe2"), "qaGe2");
  assert.throws(() => validateEnvironment("prod"), /production is disabled/);
});

test("parses an agent profile body without its frontmatter", () => {
  const parsed = parseAgentProfile(
    "---\nname: qa-reviewer\ndescription: 'Reviews tests'\n---\nPrompt body",
  );
  assert.equal(parsed.description, "Reviews tests");
  assert.equal(parsed.prompt, "Prompt body");
  assert.throws(() => parseAgentProfile("Prompt without metadata"), /frontmatter/);
});

test("blocks planning when the analyzer verdict is NOT READY", () => {
  assert.equal(
    isNotReadyForPlanning(
      "## 7. Readiness Verdict\n**NOT READY.** Clarify gaps before planning.",
    ),
    true,
  );
  assert.equal(
    isNotReadyForPlanning(
      "## 7. Readiness Verdict\n**READY FOR PLANNING.**",
    ),
    false,
  );
  assert.equal(isNotReadyForPlanning("No verdict section"), false);
});

test("rejects analyzer output that is only a file-save error", () => {
  assert.throws(
    () => validateStageOutput(
      "analyzer",
      "Unable to save the report because editing is unavailable.",
    ),
    /did not produce a valid report/,
  );
  assert.doesNotThrow(() => validateStageOutput(
    "analyzer",
    "## 1. Summary\nStory is ready for planning.",
  ));
});

test("rejects planner output without the required plan structure", () => {
  assert.throws(
    () => validateStageOutput("planner", "I need a seed file before planning."),
    /Plan Header and numbered scenarios/,
  );
  assert.doesNotThrow(() => validateStageOutput(
    "planner",
    "## Plan Header\nScope: navigation\n#### 1.1. 1.1 Navigate to My Leave",
  ));
});

test("rejects explorer and generator blocker messages instead of completing those stages", () => {
  assert.throws(
    () => validateStageOutput("explorer", "I cannot read the plan or save an exploration report."),
    /required scenario-based exploration report/,
  );
  assert.throws(
    () => validateStageOutput("generator", "Please approve creation of the spec file."),
    /structured generation report/,
  );
});

test("accepts structured explorer and generated-spec reports", () => {
  assert.doesNotThrow(() => validateStageOutput(
    "explorer",
    "## Scenario 1.1: Navigate to My Leave\nVerified elements and interaction flow.",
  ));
  assert.doesNotThrow(() => validateStageOutput(
    "generator",
    "## Generated Tests\n- `tests/PTR-30-my-leave.spec.ts`\n\nGenerated the approved story scenario.",
  ));
});

test("accepts a structured blocked generator report without a spec path", () => {
  assert.doesNotThrow(() => validateStageOutput(
    "generator",
    "## PTR-30 Generator Report\n\n**Status:** Blocked\n\nNo test files were generated because the Leave page object is missing.",
  ));
});

test("accepts the generator's blocked report even when it omits the heading", () => {
  assert.doesNotThrow(() => validateStageOutput(
    "generator",
    [
      "**Status: Blocked — no spec generated.**",
      "",
      "The existing `pageObjects` fixture has no Leave/My Leave page object.",
      "No files were changed.",
    ].join("\n"),
  ));
});

test("rejects an unblocked generator report without a generated spec path", () => {
  assert.throws(
    () => validateStageOutput(
      "generator",
      "## PTR-30 Generator Report\n\n**Status:** Complete\n\nNo test files were listed.",
    ),
    /does not list a generated Playwright spec/,
  );
});

test("reports when planner pauses for conversational file approval", () => {
  assert.throws(
    () => validateStageOutput(
      "planner",
      "Before writing, confirm the requested file change.\nReply with explicit approval.",
    ),
    /stopped to request conversational file approval/,
  );
});

test("gives the read-only analyzer its inputs and host-managed report instruction", () => {
  const prompt = makeStagePrompt({
    stage: { id: "analyzer" },
    storyKey: "PTR-30",
    storyContent: "Story body and acceptance criteria",
    previousOutputs: {},
    outputPath: "reports/PTR-30-analyzer.md",
    safetyRules: "Keep analysis read-only.",
  });

  assert.match(prompt, /Return the complete report in your final response/);
  assert.match(prompt, /the host runner will save it only to/);
  assert.match(prompt, /Keep analysis read-only/);
  assert.match(prompt, /Do not attempt file operations/);
});

test("provides the planner configured target and storage-state context", () => {
  const prompt = makeStagePrompt({
    stage: { id: "planner", usesBrowser: true },
    storyKey: "PTR-30",
    storyContent: "Use the pre-authenticated Admin session.",
    previousOutputs: {},
    outputPath: "plans/PTR-30-plan.md",
    safetyRules: "Do not use production.",
    environment: "qaGe2",
    targetOrigin: "https://opensource-demo.orangehrmlive.com",
  });

  assert.match(prompt, /Environment: qaGe2/);
  assert.match(prompt, /Playwright MCP project: chromium/);
  assert.match(prompt, /exactly one Playwright MCP call at a time/);
  assert.match(prompt, /Call planner_setup_page by itself, wait for its successful result/);
  assert.match(prompt, /Do not ask for a separate URL or seed file/);
  assert.match(prompt, /human approved this workflow run/);
  assert.match(prompt, /normal runner permission prompt remains required/);
  assert.match(prompt, /does not permit writing to any other path/);
});

test("gives generator exact-file tool approval and host-managed report instructions", () => {
  const prompt = makeStagePrompt({
    stage: { id: "generator" },
    storyKey: "PTR-30",
    storyContent: "Create tests for the approved plan.",
    previousOutputs: {},
    outputPath: "reports/PTR-30-run-generator.md",
    safetyRules: "Use permission prompts for writes.",
    fileLayout: "One spec file",
  });

  assert.match(prompt, /host runner will save it only to/);
  assert.match(prompt, /Do not ask for conversational approval/);
  assert.match(prompt, /generator_write_test/);
  assert.match(prompt, /wait for approval before writing/);
  assert.match(prompt, /propose the exact change using the file-edit tool/);
  assert.match(prompt, /Do not stop or ask conversationally just because separate approval is required/);
  assert.match(prompt, /Startup approval and spec approval do not authorize these files/);
});

test("lists the run-specific planner output in the startup authorization paths", () => {
  const paths = getRunArtifactPaths("PTR-30", "run-1");

  assert.ok(paths.includes(path.join(
    ".ai-agents",
    "workflow",
    "plans",
    "PTR-30-run-1-planner.md",
  )));
  assert.ok(paths.includes(path.join(
    ".ai-agents",
    "workflow",
    "reports",
    "PTR-30-run-1-run.json",
  )));
});

test("redirects shared agent report paths to run-specific outputs", () => {
  const prompt = "Save to .ai-agents/workflow/reports/<STORY-KEY>-analyzer.md";
  const outputPath = path.join(
    repositoryRoot,
    ".ai-agents",
    "workflow",
    "reports",
    "PTR-30-run-1-analyzer.md",
  );
  assert.equal(
    redirectProfileOutputPath(prompt, "analyzer", outputPath),
    "Save to .ai-agents/workflow/reports/PTR-30-run-1-analyzer.md",
  );
});

test("preserves agent-written reports and saves response text when no report exists", async () => {
  const temporaryDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), "copilot-runner-"),
  );
  try {
    const savedReportPath = path.join(temporaryDirectory, "saved.md");
    const responseOnlyPath = path.join(temporaryDirectory, "response.md");
    await fs.writeFile(savedReportPath, "Detailed agent report\n", "utf8");

    assert.equal(
      await persistStageOutput(savedReportPath, "Short response"),
      "Detailed agent report",
    );
    assert.equal(
      await fs.readFile(savedReportPath, "utf8"),
      "Detailed agent report\n",
    );
    assert.equal(
      await persistStageOutput(responseOnlyPath, "Response-only report"),
      "Response-only report",
    );
    assert.equal(
      await fs.readFile(responseOnlyPath, "utf8"),
      "Response-only report\n",
    );
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
});

test("denies secrets and confines agent writes to approved folders", () => {
  assert.equal(
    isSensitivePath(path.join(repositoryRoot, "environmentConfig", ".env.local")),
    true,
  );
  assert.equal(
    isSensitivePath(path.join(repositoryRoot, "Utlity-Helpers", "StorageStateAuth", "state.json")),
    true,
  );
  assert.equal(
    isAllowedWritePath(path.join(repositoryRoot, "tests", "PTR-30.spec.ts")),
    true,
  );
  assert.equal(
    isAllowedWritePath(path.join(repositoryRoot, ".github", "workflows", "deploy.yml")),
    false,
  );
  assert.equal(
    isAllowedWritePath(path.join(repositoryRoot, "tests", "..", "environmentConfig", ".env.local")),
    false,
  );
});

test("permits browser URLs only on configured HTTPS origins", () => {
  const origins = new Set(["https://qa.example.test"]);
  assert.equal(isAllowedTargetUrl("https://qa.example.test/login", origins), true);
  assert.equal(isAllowedTargetUrl("http://qa.example.test/login", origins), false);
  assert.equal(isAllowedTargetUrl("https://prod.example.test/login", origins), false);
});

test("blocks selected environment URLs that overlap production", () => {
  const sharedDemo = {
    BASE_URL: "https://opensource-demo.orangehrmlive.com",
    LOGIN_URL: "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login",
    DASHBOARD_URL: "https://opensource-demo.orangehrmlive.com/web/index.php/dashboard",
  };
  const qa = {
    BASE_URL: "https://qa.example.test",
    LOGIN_URL: "https://qa.example.test/login",
    DASHBOARD_URL: "https://qa.example.test/dashboard",
  };
  const prod = {
    BASE_URL: "https://prod.example.test",
    LOGIN_URL: "https://prod.example.test/login",
    DASHBOARD_URL: "https://prod.example.test/dashboard",
  };
  assert.deepEqual(
    [...assertNonProductionTarget(qa, prod)],
    ["https://qa.example.test"],
  );
  assert.throws(
    () => assertNonProductionTarget(qa, { ...prod, BASE_URL: qa.BASE_URL }),
    /shares the production origin/,
  );
  assert.deepEqual(
    [...assertNonProductionTarget(sharedDemo, sharedDemo)],
    ["https://opensource-demo.orangehrmlive.com"],
  );
});

test("strips secrets from the Copilot runtime environment", () => {
  const runtimeEnvironment = createRuntimeEnvironment(
    {
      PATH: "path-value",
      JIRA_API_TOKEN: "do-not-forward",
      QA_GE2_LOGIN_ADMIN_PASSWORD: "do-not-forward",
      COPILOT_HOME: "copilot-home",
    },
    "qaGe2",
  );
  assert.equal(runtimeEnvironment.PATH, "path-value");
  assert.equal(runtimeEnvironment.COPILOT_HOME, "copilot-home");
  assert.equal(runtimeEnvironment.test_env, "qaGe2");
  assert.equal("JIRA_API_TOKEN" in runtimeEnvironment, false);
  assert.equal("QA_GE2_LOGIN_ADMIN_PASSWORD" in runtimeEnvironment, false);
});

test("permission handler rejects shell and asks before writes and browser actions", async () => {
  const prompts = [];
  const permissionHandler = createPermissionHandler({
    ask: async (prompt) => {
      prompts.push(prompt);
      return true;
    },
    allowedOrigins: new Set(["https://qa.example.test"]),
  });

  const shellResult = await permissionHandler({
    kind: "shell",
    fullCommandText: "whoami",
  });
  assert.equal(shellResult.kind, "reject");

  const writeResult = await permissionHandler({
    kind: "write",
    fileName: path.join(repositoryRoot, "tests", "PTR-30.spec.ts"),
    intention: "Add test coverage",
    diff: "+test(...)",
  });
  assert.equal(writeResult.kind, "approve-once");

  const urlResult = await permissionHandler({
    kind: "url",
    url: "https://qa.example.test/login",
    intention: "Explore login",
  });
  assert.equal(urlResult.kind, "approve-once");

  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /PTR-30\.spec\.ts/);
});

test("skips browser MCP prompts but keeps planner and generator write prompts", async () => {
  const prompts = [];
  const permissionHandler = createPermissionHandler({
    ask: async (prompt) => {
      prompts.push(prompt);
      return true;
    },
    allowedOrigins: new Set(["https://qa.example.test"]),
  });

  for (const toolName of [
    "playwright-test-browser_click",
    "playwright-test-planner_setup_page",
    "playwright-test-generator_setup_page",
    "playwright-test-generator_read_log",
  ]) {
    const result = await permissionHandler({
      kind: "mcp",
      serverName: "playwright-test",
      toolName,
    }, { requiresHumanApproval: true });
    assert.equal(result.kind, "approve-once");
  }

  for (const toolName of [
    "playwright-test-planner_save_plan",
    "playwright-test-generator_write_test",
  ]) {
    const result = await permissionHandler({
      kind: "mcp",
      serverName: "playwright-test",
      toolName,
      args: { fileName: "approved-output.md" },
    });
    assert.equal(result.kind, "approve-once");
  }

  assert.equal(prompts.length, 2);
  assert.match(prompts[0], /planner_save_plan/);
  assert.match(prompts[1], /generator_write_test/);
});

test("serializes concurrent permission requests so every approval prompt is delivered", async () => {
  const events = [];
  let releaseFirst;
  const firstPermission = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const serialized = createSerializedPermissionHandler(async (request) => {
    events.push(`start:${request.toolName}`);
    if (request.toolName === "navigate") {
      await firstPermission;
    }
    events.push(`end:${request.toolName}`);
    return { kind: "approve-once" };
  });

  const navigation = serialized({ toolName: "navigate" });
  const snapshot = serialized({ toolName: "snapshot" });
  await Promise.resolve();
  assert.deepEqual(events, ["start:navigate"]);

  releaseFirst();
  assert.equal((await navigation).kind, "approve-once");
  assert.equal((await snapshot).kind, "approve-once");
  assert.deepEqual(events, [
    "start:navigate",
    "end:navigate",
    "start:snapshot",
    "end:snapshot",
  ]);
});

test("rejects browser snapshots that save to disk instead of returning page structure", async () => {
  const permissionHandler = createPermissionHandler({
    ask: async () => {
      throw new Error("Snapshot saving should be rejected before prompting.");
    },
    allowedOrigins: new Set(["https://qa.example.test"]),
  });

  const result = await permissionHandler({
    kind: "mcp",
    serverName: "playwright-test",
    toolName: "playwright-test-browser_snapshot",
    args: { filename: "dashboard-after-load.yaml" },
  });

  assert.equal(result.kind, "reject");
  assert.match(result.feedback, /instead of being returned to the agent/);
});

test("workflow stages only advance from pending to running and terminal", () => {
  const state = createInitialState({
    storyKey: "PTR-30",
    environment: "qaGe2",
    runId: "run-1",
    targetOrigin: "https://qa.example.test",
  });
  assert.equal(state.stages.xrayCoverage.status, "pending");
  updateStage(state, "analyzer", "running");
  updateStage(state, "analyzer", "completed");
  updateStage(state, "xrayCoverage", "running");
  updateStage(state, "xrayCoverage", "completed");
  assert.equal(state.stages.analyzer.status, "completed");
  assert.equal(state.stages.xrayCoverage.status, "completed");
  assert.throws(
    () => updateStage(state, "analyzer", "running"),
    /Invalid workflow transition/,
  );
});
