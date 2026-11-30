# Verification record

Updated December 1, 2026 (India). All example requirements, releases, teams and execution observations are fictional. The Jira items, Confluence page edits, Forge storage, curated graph response, OAuth exchange and external MCP results described below were real.

## Open the acceptance workspaces

Forge app `ari:cloud:ecosystem::app/2691b859-35ab-4aa7-8704-dc398ea1c4d5`. The current deployments are **2.7.0 production** and **2.9.0 development**. Both deployments passed Forge lint and the platform's manifest validation. Forge reported both installations on the latest major version.

| Environment | Workspace | Inspect |
| --- | --- | --- |
| Production | [Pathway Export Acceptance in Jira](https://one-atlas-rvmn.atlassian.net/jira/software/projects/PEA/apps/2691b859-35ab-4aa7-8704-dc398ea1c4d5/6d35c31a-a2cb-4cfb-8ca7-1834858b7023) | Slot 1 is a manually authored partner export journey. Slot 2 is the data-export sample. Slot 3 is the returns sample with the 30-to-14-day change already applied. Slot 4 contains the completed 21-day exercise and subtask PEA-13. |
| Development | [Pathway Release Lab in Jira](https://prathmeshadsod.atlassian.net/jira/software/projects/PRL/apps/2691b859-35ab-4aa7-8704-dc398ea1c4d5/6fd2d862-9d65-4c73-9c35-546bcb3113ee) | Slot 1 contains the original returns exercise, including the real verification subtask PRL-5. |

Both have Jira as the required product and Confluence connected. One administrator account exercised both installations. The signed production link opened Atlassian's installation screen. Both offered sites already had Pathway from the CLI acceptance runs. A clean installation through the signed link on a judge-owned site is an outstanding independent check. [Judge installer and instructions](judges.md)

## Production release rehearsal

On December 1, signed-in Chrome loaded the production and development project pages on the existing sites. Production slot 3 retained the 30-to-14-day example for the presentation. A fresh run in slot 4 used a different threshold:

1. From the empty slot, the app created four Jira work items (PEA-9 through PEA-12), four labeled sample observations and a Confluence policy. All four obligations initially had current evidence.
2. Publishing a change from 30 to **21 days** created version 2 of the policy. Only self-service and assisted partial returns reopened. The two other obligations retained their passes. One shared activity totaled 16 estimated person-minutes against 24 for the two individual checks.
3. The app created [PEA-13](https://one-atlas-rvmn.atlassian.net/browse/PEA-13) under PEA-9. A simulated observation passed self-service and failed assisted refunds. The planner retained the failed activity. On PEA-13, **View app actions → Verification brief** displayed both results, the current 21-day passage, the source link and the recommended work.
4. A second passing observation left the assisted branch **Conflicting**. Explicitly superseding the initial failure brought the release to **4/4**. Reloading Jira preserved zero outstanding minutes and the subtask link. The failure remained in evidence history.
5. An external MCP client read the same subtask on either side of the correction. The first read showed Verified and Failed with one 16-minute check (4.776 seconds). The second showed both Verified and zero checks (2.444 seconds). The nonexistent key PEA-999998 produced a tool error. These timings exclude OAuth.
6. The final production release reloaded both the project page and the Jira issue panel. **Refresh brief** retrieved both verified branches from PEA-13. From **Evidence**, a JSON receipt for an old build was rejected. A current receipt was accepted and submitting it again left the history at nine observations.
7. Signed-out REST requests for PEA-13 and the [Confluence policy](https://one-atlas-rvmn.atlassian.net/wiki/pages/viewpage.action?pageId=5177353) each returned HTTP 404. The public privacy notice and signed installer entry both returned HTTP 200.

[Changed requirement](images/change.jpg) · [Verification plan](images/plan.jpg) · [Completed evidence history](images/evidence.jpg). These screenshots are from signed-in Jira production.

The Journey and Verification plan screens matched the approved Cobalt & ice previews pixel-for-pixel on the desktop fixture. Both fit a 390-pixel viewport without horizontal overflow. Signed-in Jira displayed the ice-blue plan panel and black action buttons on both deployments.

The earlier DNS issue cleared for the signed-in browser. On development, the sample source-link repair completed and opening PRL-1’s **Journey specification** led to Confluence page 1703937 on the correct site.

## Deployed acceptance evidence

| Workflow | Observation |
| --- | --- |
| Empty installation and persistence | The new production project opened with onboarding. Created a named journey and build using the manual path. Returning to the same slot restored the saved data. The two environments had distinct records. |
| Real demo provisioning | Development created PRL-1 through PRL-4 and a Confluence policy. Production created PEA-1 through PEA-4 for exports and PEA-5 through PEA-8 for returns. Each sample had four labeled baseline observations. A production setup resumed after a browser interruption. |
| Selective change in returns | Changing the partial-return window from 30 to 14 days invalidated the self-service and assisted branches. The full-return and cancellation branches retained applicable passes. The exact planner selected the shared 16-person-minute check. Two separate checks would total 24 person-minutes. PRL-5 was created as a Jira subtask during the development run. |
| Independent source and ownership | Manually configured Partner export delivery on partner-rc.19. Connected PEA-2 to the Audit record passage on page 4259850, assigned Partner integrations and defined a 10-minute check. Saving a labeled human observation changed that branch from Missing to Verified. A separate retention obligation remains uncovered and visible. |
| Unrelated edits | Changing the same Confluence page's Download lifetime from 48 hours to 24 advanced it from version 1 to 2. The export browser and API branches became stale while archive cleanup, export audit and the manually recorded partner audit retained current evidence. |
| Graph and fallback | The production **Discover with Teamwork Graph** action returned PEA-1 through PEA-4 via the curated `jiraSpaceWorkItems` query with the live project ARI and the caller's permissions. Selected PEA-4, followed its Jira web link to page 4259850 and confirmed its Retention clause. The saved branch displayed **Teamwork Graph project membership · user-confirmed clause**. Earlier unsuccessful graph calls visibly fell back to Jira REST. The Jira web link and human semantic mapping have separate origins. |
| External MCP | Atlassian Administration exposed Pathway's tools. A local Python MCP SDK 1.26.0 client authorized read/search access through Atlassian OAuth and listed `verification-brief`. For PEA-2 the first response showed the partner audit Missing and the export API Verified. After a UI observation and page change, the same client returned partner Verified and export Stale, with the old and new passages, source revision 2 and a 16-minute recommendation. A fresh OAuth client on December 1 listed the tool, read the 30-to-14 change and the 16-person-minute check on PEA-5 in 4.834 seconds, and received a tool error for PEA-999998. |
| Timing | One production Chrome refresh of four work items and a shared page took 2.668 seconds from click to refreshed notice. One authenticated MCP tool call on PEA-5 took 5.770 seconds, excluding OAuth. These individual samples do not establish a latency percentile. |

Run the external check against a site where the app is installed and its tools enabled. The program starts a localhost callback, prints a URL for consent and holds its credentials in process memory. Supply an issue that the signed-in user is authorized to read.

```sh
python -m pip install mcp==1.26.0
python scripts/mcp_acceptance.py 2691b859-35ab-4aa7-8704-dc398ea1c4d5 ISSUE-KEY --cloud YOUR_SITE_CLOUD_ID --repeat
```

## Local regression and benchmark

`npm ci && npm run check` runs the tests, seeded benchmark and production UI build. All 28 tests passed. The production dependency audit reported zero known vulnerabilities. The engine tests cover normalization, heading movement, deletion, ambiguity, selective invalidation, conflicting observations, mandatory checks, gaps and the exact/heuristic boundary. The adapter-backed service tests use controlled doubles for restriction, concurrent edits, write reservation, lost responses, duplicate requests, import, provenance and correction history. They do not exercise a second human identity. For each sample domain an integration test starts from an empty store, resumes a lost create response, changes the source, checks the plan, creates a subtask, records a mixed result, explicitly supersedes a failure, and reads the resulting engineer brief through the service used by MCP.

`npm run benchmark` uses seed 92741. The exact planner matched independent exhaustive enumeration in all 180 small cases, including prerequisite and mandatory constraints. Across 707 passage observations it classified 227 changed, 368 preserved and 112 unavailable correctly. On Windows with Node 24.22.3, one run measured 0.026 ms median and 0.120 ms p95 planner time. Timing covers the planner alone. These cases have two to six obligations and three to eight checks. They do not validate real-world labor savings or the quality of large heuristic plans.

The production project page was exercised and visually reviewed in signed-in desktop Chrome. A separate local Chrome rendering of the same frontend against in-memory test adapters checked the narrow layout at 390 × 844, task-title review, recording both results from one check and revising a previously verified obligation. The shared run brought the fixture to 4/4 and revising one expectation reopened just that obligation. The narrow layout had no document-level horizontal overflow. The branch rail scrolls horizontally. In the December 1 local browser run, the shared check produced one pass and one failure. The plan retained that 16-minute check for the failed branch despite its 12-minute alternative. A subsequent explicit correction brought the release to 4/4 with zero outstanding minutes. The superseded failure and the linked test subtask remained inspectable.

## Remaining verification limits

- Both existing sites already have Pathway. The signed link reached the real site picker, and Forge CLI installed and connected both environments. A first installation through the signed link on a judge-owned site remains unobserved.
- The owner has one Atlassian identity. Live anonymous reads, a missing-key MCP call and controlled permission-revocation tests passed. An authenticated second user's access after revocation remains untested. Concurrent writes and lost Jira responses were exercised with controlled adapters.

## Judging review

| Criterion | Evidence and limitation |
| --- | --- |
| Technological implementation | The independent journey, graph receipt, constrained optimizer and external MCP before/after all exercised the deployed backend. Production reload, the subtask brief and the external before/after check passed. Independent installation and a second identity remain open. |
| Design | The branch rail, scoped before/after passage and shared-check plan explain the release decision. Tenants with unavailable sources see access guidance. Desktop received live testing and narrow layout received fixture testing. |
| Potential impact | The returns example avoids 8 estimated person-minutes of duplicate checks while preserving the unaffected branches. Team-supplied estimates and fictional cases cannot establish customer ROI. |
| Innovation | A changed clause reopens specific customer outcomes across teams. The same obligations drive a workload calculation, Jira action and current engineer brief. Users define and confirm the semantic relationships. |
| Presentation | A reviewer can reproduce the story on an installation with real Atlassian records or enter an independent journey. Video and Devpost submission are reserved for the owner’s next phase. |

The deployed Forge project aligns with Software Teams. Consuming a real Teamwork Graph query and exposing a working tool through the Atlassian MCP server meet the respective technical bonus conditions. Entry, eligibility review and judging are separate. [Codegeist rules](https://codegeist2026.devpost.com/rules) · [Curated graph queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) · [Forge MCP module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)
