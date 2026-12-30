# Current State (Manual Orchestration)

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

> **Old page:** the Copilot agents 01 to 07 and the `npm run qa:workflow` script described here were removed on 30 December 2026, so these steps no longer work. For Copilot, use [copilot-workflow.md](../copilot-workflow.md). For Claude Code, use [claude-workflow.md](../claude-workflow.md).

Human → Terminal → Agent 1 → Human → Agent 2 → Human → Agent 3...

# (# Idea : Desired State (Agentic Orchestration)
Human → Master Agent → Agent 1 → Agent 2 → Agent 3 → Human (final approval)

)


# 🚀 Daily AI QA Workflow - Quick Reference

High-level steps for using AI agents in your day-to-day work.

---

## 📋 **Step-by-Step Workflow**

### Step 1: Start the Workflow
```bash
npm run qa:workflow
```

**Terminal will ask:**
- Enter Jira story key (e.g., PTR-150)
- Enter test environment (qaGe1/qaGe2/staging/prod)
- ⚠️ If you select "prod", you'll get a warning and need to confirm

---

### Step 2: Jira Story Analysis

**Terminal asks:** `Auto-fetch story from Jira using API? (yes/no)`
# if vscode - after selecting the agent, type: "Analyze <STORY_KEY> for environment qaGe2" and press Enter.
# or 
 Analyze <STORY_KEY> for environment qaGe2.
 Read .ai-agents/workflow/reports/<STORY_KEY>-jira-story.md
 Save the full report to .ai-agents/workflow/reports/<STORY_KEY>-analyzer.md

**Option A: Auto-Fetch (Recommended)**
- Type: `yes`
- Orchestrator fetches story from Jira automatically
- Story saved to: `.ai-agents/workflow/reports/PTR-150-jira-story.md`
- Review the fetched story

**Option B: Manual Paste**
- Type: `no`
- Go to Jira in your browser
- Copy the story content
- Orchestrator will ask you to paste it later

**Terminal asks:** `Ready to run jira-story-analyzer?`
- Type: `yes` to continue

**Then:**
- Open VS Code Copilot chat
- Select agent: `01-jira-story-analyzer`
- Provide the story content (either from file or paste manually)

**Terminal asks:** `Auto-load analyzer output from file? (yes/no)`


**Option A: Auto-Load (Recommended)**
- Type: `yes`
- Orchestrator waits for agent to write to file
- Agent writes output to: `.ai-agents/workflow/reports/PTR-150-analyzer.md`
- Orchestrator loads automatically
- No paste needed

**Option B: Manual Paste**
- Type: `no`
- Copy analyzer output from chat
- Paste to terminal
- Orchestrator saves to file

**Terminal asks:** `Review the analyzer output. Continue to test planning?`
- Type: `yes` to continue

---

### Step 3: Test Planning

**Terminal asks:** `Ready to run test-planner?`
- Type: `yes` to continue

**Then:**
- Open VS Code Copilot chat
- Select agent: `02-playwright-test-planner`
- Provide the analyzer output from Step 2
- Review the generated test plan
- Add/remove scenarios if needed
- Copy the plan back to terminal when asked

**Terminal asks:** `Review the test plan. Continue to app exploration?`
- Type: `yes` to continue

---

### Step 4: Application Exploration

**Terminal asks:** `Ready to run app-explorer?`
- Type: `yes` to continue

**Terminal asks:** `Auto-load exploration output from file? (yes/no)`

**Option A: Auto-Load (Recommended)**
- Type: `yes`
- Orchestrator waits for agent to write to file
- Agent writes output to: `.ai-agents/workflow/reports/PTR-150-exploration.md`
- Orchestrator loads automatically
- No paste needed

**Option B: Manual Paste**
- Type: `no`
- Copy exploration output from chat
- Paste to terminal
- Orchestrator saves to file

**Terminal asks:** `Review the exploration output. Continue to test generation?`
- Type: `yes` to continue

---

### Step 5: Test Generation

**Terminal asks:** `Ready to run test-generator?`
- Type: `yes` to continue

**Then:**
- Open VS Code Copilot chat
- Select agent: `04-playwright-test-generator`
- Agent generates Playwright test code
- Tests saved to: `tests/` directory
- Review the generated code
- Make adjustments if needed

**Note:** Test generator writes tests directly to files. No paste needed for this step.

**Terminal asks:** `Review the generated tests. Continue to test healing?`
- Type: `yes` to continue

---

### Step 6: Test Healing (Optional)

**Terminal asks:** `Ready to run test-healer?`

**First, run tests locally:**
```bash
npm run env:qaGe2
```

**If tests pass:**
- Type: `no` to skip this step

**If tests fail:**
- Type: `yes`
- Open VS Code Copilot chat
- Select agent: `05-playwright-test-healer`
- Agent fixes the failing tests
- Re-run tests to verify

**Terminal asks:** `Review the healed tests. Continue to Xray integration?`
- Type: `yes` to continue

---

### Step 7: Xray Integration

**Terminal asks:** `Ready to run xray-integration?`
- Type: `yes` to continue

**Then:**
- Open VS Code Copilot chat
- Select agent: `06-xray-integration`
- Agent creates test cases in Xray
- Links test cases to Jira story
- Verify in Xray/Jira that test cases were created

**Terminal asks:** `Review the Xray integration results. Continue to final steps?`
- Type: `yes` to continue

---

### Step 8: Commit and Push (You Do This)

**Terminal shows final instructions:**
1. Review all generated files
2. Make any necessary adjustments
3. Commit the changes
4. Push to trigger pipeline

**Run in your terminal:**
```bash
git add .
git commit -m "Add tests for PTR-150 - [brief description]"
git push
```

**What happens next:**
- GitHub Actions CI pipeline starts automatically
- Tests run on your selected environment
- Results import to Xray
- Email report sent to you

---

## 🎯 **Quick Summary**

| Step | Action                    | Location          |
|------|---------------------------|-------------------|
|  1   | Run `npm run qa:workflow` | Terminal          |
|  2   | Jira story analysis       | Terminal → Chat   |
|  3   | Test planning             | Terminal → Chat   |
|  4   | App exploration           | Terminal → Chat   |
|  5   | Test generation           | Terminal → Chat   |
|  6   | Test healing (optional)   | Terminal → Chat   |
|  7   | Xray integration          | Terminal → Chat   |
|  8   | Commit & push             | Terminal (you)    |

---

## ⚡ **Pro Tips**

### Before Starting:
- Make sure `.env.local` has credentials for your environment
- Make sure JIRA credentials are set if using auto-fetch
- Run `npm install` if dependencies are missing

### During Workflow:
- Always review outputs before approving
- Add/remove scenarios in test plan as needed
- Run tests locally before pushing

### After Workflow:
- Check CI pipeline results in GitHub Actions
- Verify test cases in Xray/Jira
- Review email report

---

## 🆘 **Troubleshooting**

### Problem: Orchestrator says "test_env not set"
**Solution:** Make sure you entered the environment when starting the workflow

### Problem: Auto-fetch from Jira fails
**Solution:** Fall back to manual paste (type `no` when asked)

### Problem: Tests fail locally
**Solution:** Use the test-healer agent (Step 6)

### Problem: Can't find generated files
**Solution:** Check:
- Test plans: `.ai-agents/workflow/plans/`
- Reports: `.ai-agents/workflow/reports/`
- Tests: `tests/` directory

---

## 📚 **Related Documentation**

- **Beginner's Guide:** `Readme/02-BEGINNER-GUIDE.md` - Detailed explanations
- **Agent Definitions:** `.github/agents/` - Individual agent configs
- **Safety Rules:** `.ai-agents/framework/safety-rules.md` - Security guidelines

---

That's it! Follow these steps daily for AI-powered test generation. 🚀
