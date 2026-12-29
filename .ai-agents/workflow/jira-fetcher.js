/**
 * Jira Story Fetcher (JavaScript version for orchestrator)
 *
 * Helper function to fetch Jira story content using API credentials.
 * Used by the orchestrator to auto-fetch stories instead of manual copy/paste.
 */

const https = require('https');

/**
 * Fetches a Jira story using the configured JIRA credentials
 *
 * @param {string} storyKey - The Jira story key (e.g., PTR-150)
 * @returns {Promise<string>} Formatted story content
 * @throws {Error} If credentials are missing or API call fails
 */
async function fetchJiraStory(storyKey) {
  const baseUrl = process.env.JIRA_BASE_URL;
  const email = process.env.JIRA_USER_EMAIL;
  const token = process.env.JIRA_API_TOKEN;

  // Validate credentials
  if (!baseUrl || !email || !token) {
    throw new Error(
      'JIRA credentials not found in environment variables. ' +
      'Required: JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN'
    );
  }

  // Create Basic Auth header
  const auth = Buffer.from(`${email}:${token}`).toString('base64');

  return new Promise((resolve, reject) => {
    const options = {
      hostname: new URL(baseUrl).hostname,
      path: `/rest/api/2/issue/${storyKey}`,
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            const jsonData = JSON.parse(data);
            const formattedStory = formatJiraStory(jsonData);
            resolve(formattedStory);
          } catch (error) {
            reject(new Error(`Failed to parse Jira response: ${error}`));
          }
        } else if (res.statusCode === 401) {
          reject(new Error('Jira authentication failed. Check JIRA_USER_EMAIL and JIRA_API_TOKEN.'));
        } else if (res.statusCode === 404) {
          reject(new Error(`Jira story ${storyKey} not found.`));
        } else {
          reject(new Error(`Jira API returned status ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (error) => {
      reject(new Error(`Failed to connect to Jira: ${error.message}`));
    });

    req.end();
  });
}

/**
 * Formats Jira API response into readable story content
 */
function formatJiraStory(data) {
  const fields = data.fields || {};

  const summary = fields.summary || 'No summary';
  const description = fields.description?.content?.[0]?.content?.[0]?.text || fields.description || 'No description';

  // Try to find acceptance criteria in custom fields or description
  let acceptanceCriteria = 'Not specified';

  // Check common custom field names for acceptance criteria
  const customFields = Object.keys(fields).filter(key =>
    key.toLowerCase().includes('acceptance') ||
    key.toLowerCase().includes('criteria') ||
    key.toLowerCase().includes('ac')
  );

  if (customFields.length > 0) {
    const acField = fields[customFields[0]];
    if (typeof acField === 'string') {
      acceptanceCriteria = acField;
    } else if (acField?.content) {
      acceptanceCriteria = extractTextFromContent(acField.content);
    }
  }

  // Format the output
  return `
# Jira Story: ${data.key}

## Summary
${summary}

## Description
${description}

## Acceptance Criteria
${acceptanceCriteria}

## Raw Data (for reference)
Story Key: ${data.key}
Status: ${fields.status?.name || 'Unknown'}
Assignee: ${fields.assignee?.displayName || 'Unassigned'}
Priority: ${fields.priority?.name || 'Unknown'}
  `.trim();
}

/**
 * Extracts text from Jira Atlassian Document Format (ADF) content
 */
function extractTextFromContent(content) {
  if (!content || !Array.isArray(content)) {
    return 'Not specified';
  }

  return content
    .map(node => {
      if (node.type === 'text') {
        return node.text || '';
      }
      if (node.content) {
        return extractTextFromContent(node.content);
      }
      return '';
    })
    .join('\n')
    .trim();
}

/** Command line use: npm run jira:story -- <STORY_KEY> */
async function run(storyKeyArgument) {
  const fs = require('fs');
  const path = require('path');
  const storyKey = String(storyKeyArgument || '').toUpperCase();
  if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(storyKey)) {
    throw new Error('Pass the story key, for example: npm run jira:story -- <STORY_KEY>');
  }

  const envPath = path.resolve(__dirname, '../../environmentConfig/.env.local');
  if (fs.existsSync(envPath)) {
    require('dotenv').config({ path: envPath, quiet: true });
  }

  const story = await fetchJiraStory(storyKey);
  const reportDirectory = path.resolve(__dirname, 'reports');
  const reportFile = path.join(reportDirectory, `${storyKey}-jira-story.md`);
  fs.mkdirSync(reportDirectory, { recursive: true });
  fs.writeFileSync(reportFile, `${story}\n`, 'utf8');
  console.log(`Story saved to ${reportFile}`);
}

if (require.main === module) {
  run(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { fetchJiraStory };

/*
 * ====================================================================
 * FILE USAGE NOTES
 * ====================================================================
 *
 * PURPOSE:
 * This file fetches Jira story details from Jira API and formats them for
 * use in the AI QA workflow. It eliminates the need to manually copy/paste
 * story content from Jira into the chat.
 *
 * USAGE:
 * - Called by the orchestrator (.ai-agents/workflow/orchestrator.js)
 * - Run directly: npm run jira:story -- <STORY_KEY> (used by the Claude step /qa-1-plan)
 * - Used when user selects "Auto-fetch story from Jira using API?" in the workflow
 * - Requires environment variables: JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN
 *
 * WORKFLOW:
 * 1. User runs: npm run qa:workflow
 * 2. Orchestrator prompts for Jira story key (e.g., PTR-200)
 * 3. User chooses auto-fetch option
 * 4. This function calls Jira API with credentials
 * 5. Returns formatted story content with summary, description, acceptance criteria
 * 6. Orchestrator saves to .ai-agents/workflow/reports/<key>-jira-story.md
 * 7. AI agents read this file for story analysis
 *
 * ENVIRONMENT VARIABLES REQUIRED:
 * - JIRA_BASE_URL: Your Jira instance URL (e.g., https://yourcompany.atlassian.net)
 * - JIRA_USER_EMAIL: Your Jira email address
 * - JIRA_API_TOKEN: Your Jira API token (generate from Jira account settings)
 *
 * OUTPUT FORMAT:
 * Returns markdown-formatted story with:
 * - Story key and summary
 * - Description
 * - Acceptance criteria (extracted from custom fields or description)
 * - Metadata (status, assignee, priority)
 */
