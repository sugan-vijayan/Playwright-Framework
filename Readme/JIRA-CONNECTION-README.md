# Jira/Xray Connection Options

> **In VS Code:** `Ctrl + Shift + V` shows this file with proper tables. `Ctrl + K`, then `V` shows it side by side with the file. `Alt + Z` turns line wrapping on or off.

This note describes two ways to access Jira/Xray for the QA workflow. Use it to record the team's decision and implementation notes. Never put passwords, API tokens, client secrets, or other credentials in this file.

## Resolving "To review" coverage statuses

The coverage lookup creates `.ai-agents/workflow/reports/<STORY_KEY>-xray-coverage.md` with every scenario initially marked `To review`. This is a prompt for human evidence review, not an automatic verdict.

1. Open the generated coverage report.
2. Open each linked Jira/Xray Test issue.
3. Compare the Test description, steps, and expected results with the planned scenario.
4. Update every scenario row to one of these values:
   - `Covered by <TEST_KEY>` or `Covered - <TEST_KEY> - <evidence>` - the existing Test steps and expected results verify the scenario.
   - `Missing` - the existing Tests do not verify the scenario.
   - `Partial`, `Duplicate`, or `Unclear` - the match is ambiguous and needs human review.
5. Record the supporting Test key and short evidence statement in the coverage row. Do not mark a scenario `Covered` based only on title similarity.

Example:

```markdown
| 1.1 | Navigate from the Dashboard to Leave | Covered - PTR-34 - PTR-34 verifies Dashboard navigation |
| 1.2 | Navigate from Leave to My Leave | Covered - PTR-34 - PTR-34 verifies My Leave navigation |
| 2.3 | Confirm dynamic branching does not assume a fixed count | Missing - PTR-34 - PTR-34 has no dynamic branching verification |
```

Before the Tests are created in Xray, no scenario may remain as `To review`, `Partial`, `Duplicate`, or `Unclear`. If the workflow reports:

```text
Coverage report still contains scenarios marked "To review"
```

Review every unresolved row and remove those statuses. You do not need to delete the report or delete Jira/Xray issues.

After manually reviewing and updating the report, do not rerun `npm run jira:coverage -- <STORY_KEY>` unless you want to regenerate the report. Regeneration replaces the report and resets scenario verdicts to `To review`.

## What the workflow needs

- **Point 2 - Check existing coverage:** Read the Tests linked to a story, compare their steps and expected results with the approved plan, and map existing Tests to scenario IDs.
- **Later Xray integration:** Create Xray Tests only for approved scenarios that are not already covered, capture the Test keys returned by Jira/Xray, and map each key to its scenario ID.
- Use the confirmed scenario-to-Test mapping to update Playwright titles and import results.

## Option 1: Copilot Atlassian Rovo connector

Copilot connects to Atlassian through its connector flow. The user signs in and approves the access requested by the connector. Access is delegated through the connected Atlassian identity and is limited by the permissions granted and the account's Jira permissions.

**Good fit for:** Interactive, user-driven Jira lookups such as reviewing story coverage.

**Considerations:**

- Review the consent screen and organization policy before approving access.
- Do not enter credentials in chat. Sign in only through the provider's authentication page.
- Connector access is not the same as sharing a password, but it can access permitted data as the connected identity.
- Confirm with the organization administrator whether the connector is approved and how access can be revoked.
- This is not automatically available to unattended CI jobs.

**Current status:** No Atlassian connection was completed in this session.

## Option 2: Organization-managed API or MCP integration

An administrator can provide an approved integration for team use. This may be a managed MCP server or a direct API integration using a dedicated technical identity. Grant only the permissions needed for the task.

**Good fit for:** Repeatable team workflows and automation, including CI jobs.

**Access guidance:**

- For Point 2, start with read-only access to the relevant Jira project, issue links, and Xray Test coverage.
- Grant create/link permissions only when the team approves the later workflow that creates missing Tests.
- Use a dedicated service account or approved OAuth application; avoid a shared personal account.
- The local lookup expects `JIRA_BASE_URL`, `JIRA_USER_EMAIL`, `JIRA_API_TOKEN`, `XRAY_CLIENT_ID`, and `XRAY_CLIENT_SECRET`. It loads local values from the ignored `environmentConfig/.env.local` file or uses environment-injected values. Set `XRAY_GRAPHQL_URL` only if your Xray tenant uses a region-specific endpoint.
- Store tokens and client secrets in an approved secret manager or CI environment secrets. Never commit them or paste them into chat.
- Follow organization requirements for approval, audit logging, expiry, and credential rotation.

## What this repository currently supports

- `.ai-agents/workflow/jira-fetcher.js` fetches Jira story details (`npm run jira:story -- <STORY_KEY>`). It does not search for linked Xray Tests or determine scenario coverage.
- `CI-PipelineScripts/3-Upload_xray.js` imports Playwright JUnit results into Xray. It does not search existing Tests or create them.
- The Xray agent files describe the intended workflow, but their instructions alone do not provide live Jira/Xray credentials or API access.
- `.ai-agents/workflow/jira-coverage-fetcher.js` performs read-only Jira issue-link and Xray requirement-coverage lookups, fetches matched Test definitions and steps through Xray GraphQL, and writes an evidence report for human coverage review. It also lists the other Tests in the project, so repeats under another story are visible.
- `CI-PipelineScripts/4-create-xray-tests.js` creates and links the missing Tests. With `npm run xray:publish` it also reads each key back from Jira, puts it in the spec title, and comments on the story.

Run the lookup from the repository root with:

```sh
npm run jira:coverage -- <STORY_KEY>
```

The report is written to `.ai-agents/workflow/reports/<STORY_KEY>-xray-coverage.md`. Review it locally for confidential test data before sharing it. The script does not create, edit, or link Jira/Xray issues; it leaves coverage verdicts for human review.

## Suggested coverage review output

For each planned scenario, record:

| Scenario ID | Existing Xray Test key(s) | Coverage | Evidence / question |
|---|---|---|---|
| Example: 1.1 | Example: PTR-37 | Covered / Partial / Missing / Duplicate / Unclear | Explain the match or what needs review |

Do not treat similar titles as proof of coverage. Compare the Test steps and expected results with the approved scenario. Ask for human review when the match is ambiguous. Point 2 is read-only: do not create or modify Xray Tests during the review.

## Team decision and notes

- **Evaluation order:** Considered the Copilot Atlassian Rovo connector first; the connection was not completed. Proceeding with the organization-managed API option.
- **Selected option:** Option 2 - framework API automation. Start with a read-only Jira/Xray coverage lookup.
- **Approved by / team:** TBD
- **Required access scope:** TBD
- **Integration owner:** TBD
- **Implementation notes:** Add non-sensitive decisions and setup notes here.
