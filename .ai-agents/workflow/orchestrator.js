#!/usr/bin/env node

/**
 * AI QA Workflow Orchestrator
 *
 * This script coordinates the AI QA workflow with human approval gates.
 * It can work with:
 * - GitHub Copilot agents in VS Code (.ai-agents/agents/)
 * - Devin Desktop with custom prompts (.ai-agents/workflow/prompts/)
 *
 * Workflow:
 * 1. Jira Story Analyzer → Approval →
 * 2. Test Planner → Approval →
 * 3. App Explorer → Approval →
 * 4. Test Generator → Approval →
 * 5. Xray Integration → Approval →
 * 6. Human commits and pushes code
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const WORKFLOW_DIR = __dirname;
const PLANS_DIR = path.join(WORKFLOW_DIR, 'plans');
const REPORTS_DIR = path.join(WORKFLOW_DIR, 'reports');

// Ensure directories exist
[WORKFLOW_DIR, PLANS_DIR, REPORTS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise(resolve => {
    rl.question(prompt, resolve);
  });
}

function logStep(step, message) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[STEP ${step}] ${message}`);
  console.log('='.repeat(60));
}

function logInfo(message) {
  console.log(`\nℹ️  ${message}`);
}

function logSuccess(message) {
  console.log(`\n✅ ${message}`);
}

function logWarning(message) {
  console.log(`\n⚠️  ${message}`);
}

function logError(message) {
  console.log(`\n❌ ${message}`);
}

async function requestApproval(prompt) {
  const answer = await question(`${prompt}\nContinue? (yes/no): `);
  return answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y';
}

async function main() {
  console.log('\n' + '='.repeat(60));
  console.log('AI QA Workflow Orchestrator');
  console.log('='.repeat(60));

  // Get workflow input
  const jiraKey = await question('\nEnter Jira story key (e.g., PTR-123): ');
  const environment = await question('Enter test environment (qaGe1/qaGe2/staging): ');

  if (!jiraKey) {
    logError('Jira story key is required');
    process.exit(1);
  }

  const workflowFile = path.join(REPORTS_DIR, `workflow-${jiraKey}-${Date.now()}.json`);
  const workflowState = {
    jiraKey,
    environment,
    timestamp: new Date().toISOString(),
    steps: {}
  };

  try {
    // Step 1: Jira Story Analyzer
    logStep(1, 'Jira Story Analysis');
    logInfo('The jira-story-analyzer agent will fetch and analyze the Jira story.');
    logInfo('It will identify gaps, ambiguities, and questions in acceptance criteria.');

    const analyzerApproved = await requestApproval('Ready to run jira-story-analyzer?');
    if (!analyzerApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    workflowState.steps.analyzer = {
      status: 'pending',
      output: null
    };

    logInfo('Run the jira-story-analyzer agent:');
    console.log('  - In VS Code with Copilot: Select "jira-story-analyzer" from agent dropdown');
    console.log('  - In Devin Desktop: Use the prompt from .ai-agents/workflow/prompts/jira-story-analyzer.md');
    console.log(`  Input: Jira Story Key: ${jiraKey}, Environment: ${environment}`);

    const analyzerOutput = await question('Paste the analyzer output here (or press Enter to skip): ');
    if (analyzerOutput) {
      const analyzerFile = path.join(REPORTS_DIR, `${jiraKey}-analyzer.md`);
      fs.writeFileSync(analyzerFile, analyzerOutput);
      workflowState.steps.analyzer = {
        status: 'completed',
        output: analyzerFile
      };
      logSuccess(`Analyzer output saved to ${analyzerFile}`);
    }

    const analyzerReviewApproved = await requestApproval('Review the analyzer output. Continue to test planning?');
    if (!analyzerReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 2: Test Planner
    logStep(2, 'Test Planning');
    logInfo('The test-planner agent will create a comprehensive test plan.');
    logInfo('It will identify happy path (smoke) and regression scenarios.');

    const plannerRunApproved = await requestApproval('Ready to run test-planner?');
    if (!plannerRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the test-planner agent with the analyzer output.');
    const plannerOutput = await question('Paste the test plan output here (or press Enter to skip): ');
    if (plannerOutput) {
      const planFile = path.join(PLANS_DIR, `${jiraKey}-plan.md`);
      fs.writeFileSync(planFile, plannerOutput);
      workflowState.steps.planner = {
        status: 'completed',
        output: planFile
      };
      logSuccess(`Test plan saved to ${planFile}`);
    }

    const planReviewApproved = await requestApproval('Review the test plan. Continue to app exploration?');
    if (!planReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 3: App Explorer
    logStep(3, 'Application Exploration');
    logInfo('The app-explorer agent will explore the application using Playwright MCP.');
    logInfo('It will identify page elements, navigation flows, and interaction patterns.');

    const explorerRunApproved = await requestApproval('Ready to run app-explorer?');
    if (!explorerRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the app-explorer agent with the test plan.');
    logInfo(`Application URL: Set BASE_URL for ${environment} environment`);
    const explorerOutput = await question('Paste the exploration output here (or press Enter to skip): ');
    if (explorerOutput) {
      const explorerFile = path.join(REPORTS_DIR, `${jiraKey}-exploration.md`);
      fs.writeFileSync(explorerFile, explorerOutput);
      workflowState.steps.explorer = {
        status: 'completed',
        output: explorerFile
      };
      logSuccess(`Exploration output saved to ${explorerFile}`);
    }

    const explorerReviewApproved = await requestApproval('Review the exploration output. Continue to test generation?');
    if (!explorerReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 4: Test Generator
    logStep(4, 'Test Generation');
    logInfo('The test-generator agent will generate Playwright test code.');
    logInfo('It will use the test plan and exploration results to create tests.');

    const generatorRunApproved = await requestApproval('Ready to run test-generator?');
    if (!generatorRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the test-generator agent with the test plan and exploration output.');
    logInfo('Generated tests will be saved to the tests/ directory.');

    const generatorReviewApproved = await requestApproval('Review the generated tests. Continue to Xray integration?');
    if (!generatorReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 5: Xray Integration
    logStep(5, 'Xray Integration');
    logInfo('The xray-integration agent will create test cases in Xray via API.');
    logInfo('It will link test cases to the Jira story and apply appropriate tags.');

    const xrayRunApproved = await requestApproval('Ready to run xray-integration?');
    if (!xrayRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the xray-integration agent with the test plan.');
    logInfo('Make sure XRAY_CLIENT_ID, XRAY_CLIENT_SECRET, and JIRA credentials are set as environment variables.');

    const xrayReviewApproved = await requestApproval('Review the Xray integration results. Continue to final steps?');
    if (!xrayReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 6: Final Instructions
    logStep(6, 'Final Steps');
    logSuccess('Agent workflow completed!');
    logInfo('Next steps (manual):');
    console.log('  1. Review all generated files:');
    console.log(`     - Test plan: ${planFile}`);
    console.log(`     - Exploration: ${explorerFile}`);
    console.log('     - Generated tests: tests/ directory');
    console.log('  2. Make any necessary adjustments');
    console.log('  3. Commit the changes: git add . && git commit -m "Add tests for STORY_KEY"');
    console.log('  4. Push to trigger pipeline: git push');
    console.log('  5. The pipeline will run tests and import results to Xray');

    // Save workflow state
    fs.writeFileSync(workflowFile, JSON.stringify(workflowState, null, 2));
    logSuccess(`Workflow state saved to ${workflowFile}`);

  } catch (error) {
    logError(`Workflow failed: ${error.message}`);
    process.exit(1);
  } finally {
    rl.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = { main };
