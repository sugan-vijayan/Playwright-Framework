#!/usr/bin/env node

/**
 * AI QA Workflow Orchestrator
 *
 * This script coordinates the AI QA workflow with human approval gates.
 * It can work with:
 * - GitHub Copilot agents in VS Code (.github/agents/)
 * - Devin Desktop with custom prompts (.ai-agents/workflow/prompts/)
 *
 * Workflow:
 * 1. Jira Story Analyzer → Approval →
 * 2. Test Planner → Approval →
 * 3. Read-only Xray Coverage Review → Approval →
 * 4. App Explorer → Approval →
 * 5. Test Generator → Approval →
 * 6. Test Healer → Approval →
 * 7. Xray Integration → Approval →
 * 8. Human commits and pushes code
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Import Jira fetcher (JavaScript version for Node.js)
let fetchJiraStory;
try {
  fetchJiraStory = require('./jira-fetcher').fetchJiraStory;
} catch (error) {
  console.warn('Warning: jira-fetcher not available. Auto-fetch will not work.');
  fetchJiraStory = null;
}

const WORKFLOW_DIR = __dirname;
const PLANS_DIR = path.join(WORKFLOW_DIR, 'plans');
const REPORTS_DIR = path.join(WORKFLOW_DIR, 'reports');

// Ensure directories exist
[WORKFLOW_DIR, PLANS_DIR, REPORTS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Helper functions for file-based communication
function writeAgentOutput(jiraKey, stepName, content) {
  const filename = `${jiraKey}-${stepName}.md`;
  const filepath = path.join(REPORTS_DIR, filename);
  fs.writeFileSync(filepath, content);
  return filepath;
}

function readAgentOutput(jiraKey, stepName) {
  const filename = `${jiraKey}-${stepName}.md`;
  const filepath = path.join(REPORTS_DIR, filename);
  if (fs.existsSync(filepath)) {
    return fs.readFileSync(filepath, 'utf8');
  }
  return null;
}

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
  const environment = await question('Enter test environment (qaGe1/qaGe2/staging/prod): ');

  if (!jiraKey) {
    logError('Jira story key is required');
    process.exit(1);
  }

  // Validate environment
  const allowedEnvironments = ['qaGe1', 'qaGe2', 'staging', 'prod'];
  if (!allowedEnvironments.includes(environment)) {
    logError(`Invalid environment. Must be one of: ${allowedEnvironments.join(', ')}`);
    process.exit(1);
  }

  // Prod environment warning
  if (environment === 'prod') {
    logWarning('⚠️  You selected PROD environment.');
    logWarning('This will run tests against production.');
    const prodConfirm = await question('Do you want to run in PROD? (yes/no): ');
    if (prodConfirm.toLowerCase() !== 'yes') {
      logWarning('Workflow cancelled. Please select a test environment.');
      process.exit(0);
    }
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

    // Ask if user wants to auto-fetch from Jira
    let storyContent = '';
    if (fetchJiraStory) {
      const fetchMethod = await question('Auto-fetch story from Jira using API? (yes/no): ');
      if (fetchMethod.toLowerCase() === 'yes') {
        try {
          logInfo('Fetching story from Jira...');
          storyContent = await fetchJiraStory(jiraKey);
          logSuccess('Story fetched successfully!');
          const storyFile = path.join(REPORTS_DIR, `${jiraKey}-jira-story.md`);
          fs.writeFileSync(storyFile, storyContent);
          logInfo(`Story saved to ${storyFile}`);
          logInfo('You can now use this content with the jira-story-analyzer agent.');
        } catch (error) {
          logError(`Failed to fetch from Jira: ${error.message}`);
          logInfo('Falling back to manual paste.');
        }
      }
    }

    logInfo('Run the jira-story-analyzer agent:');
    console.log('  - In VS Code with Copilot: Select "01-jira-story-analyzer" from agent dropdown');
    console.log('  - In Devin Desktop: Use the prompt from .ai-agents/workflow/prompts/01-jira-story-analyzer.md');
    console.log(`  Input: Jira Story Key: ${jiraKey}, Environment: ${environment}`);

    if (storyContent) {
      console.log(`  Story content available at: ${path.join(REPORTS_DIR, `${jiraKey}-jira-story.md`)}`);
    }

    // Ask if user wants auto-load or manual paste
    const analyzerAutoLoad = await question('Auto-load analyzer output from file? (yes/no): ');
    let analyzerFile = path.join(REPORTS_DIR, `${jiraKey}-analyzer.md`);

    if (analyzerAutoLoad.toLowerCase() === 'yes') {
      logInfo('Waiting for agent to write analyzer output to file...');
      logInfo(`Expected file: ${analyzerFile}`);
      logInfo('Run the 01-jira-story-analyzer agent with the story content.');
      
      // Wait for file to appear
      let attempts = 0;
      const maxAttempts = 900; // 900 seconds timeout
      while (!fs.existsSync(analyzerFile) && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
      }
      
      if (fs.existsSync(analyzerFile)) {
        workflowState.steps.analyzer = {
          status: 'completed',
          output: analyzerFile
        };
        logSuccess(`Analyzer output loaded from ${analyzerFile}`);
      } else {
        logError('Timeout waiting for analyzer file. Falling back to manual paste.');
        const analyzerOutput = await question('Paste the analyzer output here: ');
        if (analyzerOutput) {
          fs.writeFileSync(analyzerFile, analyzerOutput);
          workflowState.steps.analyzer = {
            status: 'completed',
            output: analyzerFile
          };
          logSuccess(`Analyzer output saved to ${analyzerFile}`);
        }
      }
    } else {
      const analyzerOutput = await question('Paste the analyzer output here (or press Enter to skip): ');
      if (analyzerOutput) {
        fs.writeFileSync(analyzerFile, analyzerOutput);
        workflowState.steps.analyzer = {
          status: 'completed',
          output: analyzerFile
        };
        logSuccess(`Analyzer output saved to ${analyzerFile}`);
      } else {
        // Check if analyzer already wrote the file
        if (fs.existsSync(analyzerFile)) {
          workflowState.steps.analyzer = {
            status: 'completed',
            output: analyzerFile
          };
          logSuccess(`Analyzer output found at ${analyzerFile}`);
        }
      }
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

    // Ask if user wants auto-load or manual paste
    const plannerAutoLoad = await question('Auto-load test plan from file? (yes/no): ');
    let planFile = path.join(PLANS_DIR, `${jiraKey}-plan.md`);

    if (plannerAutoLoad.toLowerCase() === 'yes') {
      logInfo('Waiting for agent to write test plan to file...');
      logInfo(`Expected file: ${planFile}`);
      logInfo('Run the 02-playwright-test-planner agent with the analyzer output.');
      
      // Wait for file to appear
      let attempts = 0;
      const maxAttempts = 900; // 900 seconds timeout
      while (!fs.existsSync(planFile) && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
      }
      
      if (fs.existsSync(planFile)) {
        workflowState.steps.planner = {
          status: 'completed',
          output: planFile
        };
        logSuccess(`Test plan loaded from ${planFile}`);
      } else {
        logError('Timeout waiting for test plan file. Falling back to manual paste.');
        const plannerOutput = await question('Paste the test plan output here: ');
        if (plannerOutput) {
          fs.writeFileSync(planFile, plannerOutput);
          workflowState.steps.planner = {
            status: 'completed',
            output: planFile
          };
          logSuccess(`Test plan saved to ${planFile}`);
        }
      }
    } else {
      logInfo('Please run the 02-playwright-test-planner agent with the analyzer output.');
      const plannerOutput = await question('Paste the test plan output here (or press Enter to skip): ');
      if (plannerOutput) {
        fs.writeFileSync(planFile, plannerOutput);
        workflowState.steps.planner = {
          status: 'completed',
          output: planFile
        };
        logSuccess(`Test plan saved to ${planFile}`);
      } else {
        // Check if planner already wrote the file
        if (fs.existsSync(planFile)) {
          workflowState.steps.planner = {
            status: 'completed',
            output: planFile
          };
          logSuccess(`Test plan found at ${planFile}`);
        }
      }
    }

    const planReviewApproved = await requestApproval('Review the test plan. Continue to Xray coverage review?');
    if (!planReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 3: Read-only Xray Coverage Review
    logStep(3, 'Read-only Xray Coverage Review');
    const coverageReportFile = path.join(REPORTS_DIR, `${jiraKey}-xray-coverage.md`);
    logInfo(`Run: npm run jira:coverage -- ${jiraKey}`);
    logInfo(`Review and update every scenario in: ${coverageReportFile}`);
    logInfo('Compare Test steps and expected results, not just titles. Resolve ambiguous, partial, or duplicate matches before continuing.');
    logInfo('Set each scenario disposition to Covered or Missing only after review, and record the supporting Test key(s) and evidence.');
    const coverageReviewApproved = await requestApproval('Has the coverage report been generated and reviewed, with every scenario disposition resolved?');
    if (!coverageReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }
    if (!fs.existsSync(coverageReportFile)) {
      logError(`Coverage report not found: ${coverageReportFile}`);
      logInfo(`Run npm run jira:coverage -- ${jiraKey} and review the report before continuing.`);
      process.exit(1);
    }
    const coverageReport = fs.readFileSync(coverageReportFile, 'utf8');
    const unresolvedCoverageStatuses = ['To review', 'Partial', 'Duplicate', 'Unclear'];
    const unresolvedStatus = unresolvedCoverageStatuses.find(status =>
      coverageReport.includes(`| ${status} |`)
    );
    if (unresolvedStatus) {
      logError(`Coverage report still contains scenarios marked "${unresolvedStatus}". Resolve them to Covered or Missing, with evidence, before continuing.`);
      process.exit(1);
    }
    workflowState.steps.coverage = {
      status: 'completed',
      output: coverageReportFile
    };

    // Step 4: App Explorer
    logStep(4, 'Application Exploration');
    logInfo('The app-explorer agent will explore the application using Playwright MCP.');
    logInfo('It will identify page elements, navigation flows, and interaction patterns.');

    const explorerRunApproved = await requestApproval('Ready to run app-explorer?');
    if (!explorerRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Ask if user wants auto-load or manual paste
    const explorerAutoLoad = await question('Auto-load exploration output from file? (yes/no): ');
    let explorerFile = path.join(REPORTS_DIR, `${jiraKey}-exploration.md`);

    if (explorerAutoLoad.toLowerCase() === 'yes') {
      logInfo('Waiting for agent to write exploration output to file...');
      logInfo(`Expected file: ${explorerFile}`);
      logInfo('Run the 03-app-explorer agent with the test plan.');
      logInfo(`Application URL: Set BASE_URL for ${environment} environment`);
      
      // Wait for file to appear
      let attempts = 0;
      const maxAttempts = 900; // 900 seconds timeout
      while (!fs.existsSync(explorerFile) && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
      }
      
      if (fs.existsSync(explorerFile)) {
        workflowState.steps.explorer = {
          status: 'completed',
          output: explorerFile
        };
        logSuccess(`Exploration output loaded from ${explorerFile}`);
      } else {
        logError('Timeout waiting for exploration file. Falling back to manual paste.');
        const explorerOutput = await question('Paste the exploration output here: ');
        if (explorerOutput) {
          fs.writeFileSync(explorerFile, explorerOutput);
          workflowState.steps.explorer = {
            status: 'completed',
            output: explorerFile
          };
          logSuccess(`Exploration output saved to ${explorerFile}`);
        }
      }
    } else {
      logInfo('Please run the 03-app-explorer agent with the test plan.');
      logInfo(`Application URL: Set BASE_URL for ${environment} environment`);
      const explorerOutput = await question('Paste the exploration output here (or press Enter to skip): ');
      if (explorerOutput) {
        fs.writeFileSync(explorerFile, explorerOutput);
        workflowState.steps.explorer = {
          status: 'completed',
          output: explorerFile
        };
        logSuccess(`Exploration output saved to ${explorerFile}`);
      } else {
        // Check if explorer already wrote the file
        if (fs.existsSync(explorerFile)) {
          workflowState.steps.explorer = {
            status: 'completed',
            output: explorerFile
          };
          logSuccess(`Exploration output found at ${explorerFile}`);
        }
      }
    }

    const explorerReviewApproved = await requestApproval('Review the exploration output. Continue to test generation?');
    if (!explorerReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 5: Test Generator
    logStep(5, 'Test Generation');
    logInfo('The test-generator agent will generate Playwright test code.');
    logInfo('It will use the test plan and exploration results to create tests.');

    const generatorRunApproved = await requestApproval('Ready to run test-generator?');
    if (!generatorRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the 04-playwright-test-generator agent with the test plan and exploration output.');
    logInfo('Generated tests will be saved to the tests/ directory.');

    const generatorReviewApproved = await requestApproval('Review the generated tests. Continue to test healing?');
    if (!generatorReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 6: Test Healer
    logStep(6, 'Test Healing (Optional)');
    logInfo('The test-healer agent will debug and fix any failing Playwright tests.');
    logInfo('It will update selectors, fix assertions, and iterate until tests pass.');

    const healerRunApproved = await requestApproval('Ready to run test-healer?');
    if (!healerRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the 05-playwright-test-healer agent to fix any failing tests.');
    logInfo('If tests are already passing, you can skip this step.');

    const healerReviewApproved = await requestApproval('Review the healed tests. Continue to Xray integration?');
    if (!healerReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    // Step 7: Xray Integration
    logStep(7, 'Xray Integration');
    logInfo('The xray-integration agent will reuse reviewed existing Test keys and create only approved missing Tests.');
    logInfo(`It must use the reviewed coverage report: ${coverageReportFile}`);
    logInfo('It will record the Xray keys in the Xray report. After approval, each spec title is renamed to start with its Xray key.');
    const xrayReportFile = path.join(REPORTS_DIR, `${jiraKey}-xray.md`);
    logInfo(`Required Xray report: ${xrayReportFile}`);

    const xrayRunApproved = await requestApproval('Ready to run xray-integration?');
    if (!xrayRunApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }

    logInfo('Please run the 06-xray-integration agent with the test plan, coverage report, and generated spec files.');
    logInfo('The configured xray-integration agent has workspace search/edit tools only; use an authorized API-capable runner for remote Xray changes.');
    logInfo('The agent should write output to .ai-agents/workflow/reports/<key>-xray.md');

    const xrayReviewApproved = await requestApproval('Review the Xray integration results. Continue to final steps?');
    if (!xrayReviewApproved) {
      logWarning('Workflow cancelled by user');
      process.exit(0);
    }
    if (!fs.existsSync(xrayReportFile)) {
      logError(`Xray report not found: ${xrayReportFile}`);
      process.exit(1);
    }
    workflowState.steps.xray = {
      status: 'completed',
      output: xrayReportFile
    };

    // Step 7: Final Instructions
    logStep(8, 'Final Steps');
    logSuccess('Agent workflow completed!');
    logInfo('Next steps (manual):');
    console.log('  1. Review all generated files:');
    console.log(`     - Test plan: ${planFile}`);
    console.log(`     - Xray coverage review: ${coverageReportFile}`);
    console.log(`     - Xray Test-key mapping: ${xrayMappingFile}`);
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
