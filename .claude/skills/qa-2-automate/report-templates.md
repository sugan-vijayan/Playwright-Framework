# Templates for step 2

Never put a password, token or cookie in either report.

## `<KEY>-exploration.md`

```md
# Exploration: <KEY>
Environment: <ENV>. Date: <date>.

## Scenario <ID>: <name>
- Start page: <path, no host>
- Confirmed locators: <element: locator>
- What happens: <action, then result>
- Waits and states: <loading, message, empty state, and what shows while a slow service has not answered>
- Window sizes: <what differs in a small and a large window>
- Page object: <existing method to reuse, or new method needed>

## Console errors and failed requests
## Elements with no role, label or test id
| Page | Element | Suggested test id |
|---|---|---|

## Differences from the plan
## Not reached, with the reason
```

## `<KEY>-test-report.md`

```md
# Test Report: <KEY> - <story summary>
Environment: <ENV>. Browser: <browser>. Date: <date>.
**Result:** Exit criteria met | Not met (<which>)

## Summary
| Planned | Automated | Passed | Failed | Not automated |
|---|---|---|---|---|

## Traceability
| Criterion | Scenario | Priority | Tag | Test file | Result | Xray Test | Defect |
|---|---|---|---|---|---|---|---|

## Exit criteria
| Criterion | Met? | Evidence |
|---|---|---|

## Failures and their cause
| Scenario | Cause (test, environment, application) | What was done |
|---|---|---|

## Defects to raise
### <title>
- Scenario and criterion:
- Environment and browser:
- Steps to reproduce:
- Expected:
- Actual:
- Suggested severity, with the reason:
- Evidence: <screenshot path>

## Not automated, with the reason
## Remaining risks
```

The human raises the defects in Jira. Put the Jira key in the Defect column when they give it.
