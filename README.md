# Pathway

**Know exactly what needs re-verification before you ship.**

Pathway is a Jira project workspace for QA leads and release managers coordinating a customer journey across teams. Connect each branch to an engineering item and a governing passage. When the passage changes, Pathway shows which results are stale, which still apply to the recorded build, and which shared checks cover the outstanding work.

[Installation and judge walkthrough](docs/judges.md) · [Verification record](docs/verification.md) · [Operating costs](docs/costs.md) · [Privacy notice](https://gist.github.com/PrathmeshAdsod/4aefbf8c5487676d5cd2d3d363ee13f9)

## Architecture

| Layer | Responsibility |
| --- | --- |
| Jira project page and issue panel | React Custom UI for configuring a journey, reviewing changed passages, planning checks, creating subtasks and recording results. |
| Forge resolver and MCP action | The two entry points share one authorization, evidence and planning service. The MCP action returns a read-only brief for an accessible Jira work item. |
| Atlassian adapters | Read Jira descriptions, links, create metadata and Confluence page content as the current user. Optional Teamwork Graph discovery finds the project's work items. Users confirm the governing passage and expected behavior. |
| Verification engine | Normalize supported ADF, anchor by local ID or unique heading, fingerprint content and enclosing headings, compare evidence for the selected build and scope, then compute a constrained cover. |
| Storage and writes | Installation-scoped Forge custom entities persist journeys, revisions, evidence and write receipts. Conditional transactions detect concurrent writers. A pending receipt protects external Jira creation across retries. |

An inaccessible source hides the entire shared journey until the caller can read it. A missing or ambiguous passage in an accessible document yields **Unknown** for the affected obligation. New builds and revised requirements reopen prior passes. Current failures, conflicting results, missing required checks and uncovered obligations are visible. The release lead owns the final decision.

The planner minimizes total estimated person-minutes across coverable obligations for up to 14 candidate activities, including prerequisite costs, outstanding mandatory checks and each activity with a current failure. Larger instances use weighted greedy coverage. The output distinguishes the method, reports unresolved obligations and explains why each check was included. When an independent single-obligation plan covers the same work at higher estimated cost, the UI displays both estimates.

## Development

Use Node 24.22.3 or a supported newer Node 24 release, npm, Forge CLI 16, and a Jira Cloud site with Confluence for cross-product testing. Authenticate the CLI as an app contributor. The manifest is bound to Pathway's registered app. Contributors deploy to its development environment.

```sh
npm ci
npm run check
forge lint
forge deploy -e development
forge install -e development --site YOUR-SITE.atlassian.net --product jira
forge install -e development --site YOUR-SITE.atlassian.net --product confluence
```

Open a Jira project and select **Pathway**. Rebuild the Custom UI before deploying frontend changes. Use the official signed installer for judge sites. Source checkout, an API key and an external server are unnecessary for site users.

## Boundaries

- Each project has four journey slots. A slot supports 20 obligations, 24 activities and 85,000 bytes of persisted state. Full slots explain how to continue in a new journey.
- Supported source content includes headings, paragraphs, lists, links and common text marks. Opaque media, tables and unsupported macros require a supported passage. Refresh on demand. Baseline and recorded observations remain inspectable across source revisions.
- A shared evidence record represents the reporter's observation. Imported JSON is attributed to its uploader. Verify the underlying execution in the linked system. Fictional sample runs are marked in the application.
- Jira subtasks require an available subtask type and supported create fields. Persistent uncertainty after an upstream write requires reconciliation with the matching Jira key, including after the release scope changes.
- Graph and external MCP availability depend on the site's edition, permissions and admin settings. Source reads and the Jira issue panel work independently of those optional integrations.
