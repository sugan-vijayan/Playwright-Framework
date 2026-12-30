<!-- The scripts read the #### headings and the bold scenario fields. Keep them exactly, one line per field. -->
# Test Plan: <KEY> - <story summary>
Status: Draft

## Readiness
- **Verdict:** READY | READY WITH ASSUMPTIONS
- **Reason:** <one line>
- **Report:** `.ai-agents/workflow/reports/<KEY>-readiness.md`

## Strategy

### Scope
- In scope: <features, roles, criteria>
- Out of scope: <with the reason>
- Edge cases left out: <only what cannot be tested now or has almost no value, with the reason; useful ones are scenarios>
- Stays manual: <with the reason>

### Approach
- Levels: <UI, API, and why>
- Types: <functional, negative, boundary, regression>
- Design techniques: <where each one is used>
- Non-functional: <performance, security, accessibility: what is checked, or "Not applicable" and why>

### Environment and data
- Environment: <ENV>
- Browser: <projects in playwright.config.ts, for example Chromium desktop; name what is not covered>
- Login and roles: <saved admin session, logged out, or another role>
- Test data: <synthetic; where it comes from; how it is cleaned up>

### Risks
| Risk | Likelihood | Impact | How the tests reduce it |
|---|---|---|---|

### Entry criteria
- The verdict is READY, or the assumptions are approved.
- <ENV> opens, login works, and the test data is available.

### Exit criteria
- Every acceptance criterion has a passing test or an existing Xray Test.
- Every P1 scenario passes. No blocker or critical defect is open; the human has accepted any other open defect.
- The new tests pass 3 times in a row.
- Every test is linked to the story in Xray.

### Assumptions and open questions
1. <assumption or question, with its criterion>

## Scenarios
### 1. <group>
#### 1.1 <scenario name>
- **Acceptance criterion:** AC1 | Not in a criterion: <edge case, and why it matters>
- **Priority:** P1
- **Type:** Functional | Negative | Boundary | Security | Accessibility | Performance
- **Level:** UI | API
- **Tag:** @smoke
- **Why this tag:** <one line>
- **Preconditions:** <state, role>
- **Test data:** <synthetic values>
- **Steps:**
  1. <step>
- **Expected outcome:** <business result>
- **Fails if:** <what must make this test fail>

## Removed as already covered
| Scenario | Name | Existing Xray Test | Evidence |
|---|---|---|---|

## Acceptance criteria coverage
| Criterion | Scenarios or existing Xray Tests |
|---|---|

## Review and approval
| Role | Who | Result | Date |
|---|---|---|---|
| Author | Copilot, /qa-1-plan | | |
| Reviewer | qa-copilot-reviewer agent | | |
| Approver | <human> | | |
