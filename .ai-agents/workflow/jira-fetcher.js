/**
 * Jira Story Fetcher
 *
 * Helper function to fetch Jira story content using API credentials.
 * Used by step 1 (qa-1-plan) in Claude Code and GitHub Copilot instead of manual copy/paste.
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
      path: `/rest/api/2/issue/${storyKey}?expand=names`, // names = the display name of each field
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

  const acceptanceCriteria = findAcceptanceCriteria(fields, data.names);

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
 * Finds the acceptance criteria field by its display name in Jira ("Acceptance Criteria" or "AC").
 * The field key does not help, because Jira names custom fields like customfield_10050.
 */
function findAcceptanceCriteria(fields, names = {}) {
  for (const [key, name] of Object.entries(names)) {
    if (!/acceptance\s*criteri|^ac$/i.test(String(name).trim())) continue;

    const value = fields[key];
    const text = typeof value === 'string' ? value.trim() : value?.content ? extractTextFromContent(value.content) : '';
    if (text) return text;
  }
  return 'Not specified';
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

module.exports = { fetchJiraStory, formatJiraStory };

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
 * - Run directly: npm run jira:story -- <STORY_KEY> (used by step 1, qa-1-plan)
 * - Requires environment variables: JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN
 *
 * WORKFLOW:
 * 1. Step 1 runs: npm run jira:story -- <STORY_KEY>
 * 2. This script calls the Jira API with credentials
 * 3. It formats the summary, description and acceptance criteria
 * 4. It saves them to .ai-agents/workflow/reports/<key>-jira-story.md
 * 5. AI agents read this file for story analysis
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
