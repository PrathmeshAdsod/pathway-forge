# Try Pathway

[Install Pathway on your Atlassian site](https://developer.atlassian.com/console/install/2691b859-35ab-4aa7-8704-dc398ea1c4d5?signature=AYABeHhbwonN0ygekzDCO3yEZQ0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBbhyN5t8IeHTsw3iGg5cXhgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDHre7SuMM3qn83sbEQIBEIA7uCkNYkgEzoUJb5kHrXvcnDpWTSoq%2Bym%2FuzAsbsmwZueWONXH%2BYBrkGer0JpKJVwkho52O14IpGtrcGEAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGDlbEhE6C8iB%2F%2FukqU%2F6pFAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMOcILJtEzs6LDbH2TAgEQgDvJVkGZV4Ndjj9wSthqULr%2BdTadr78%2BRHrrsvx2D1Xypmgj8Q9MIw2af9V5KVAG653na4FoHItMslVK8wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAZVgU0Z83WcRbCUS3z3Ur40AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxGodgMaAQ8uQ0yJ5gCARCAO4cFHeV2um%2F1BA%2B6deRppZB2z7Ib5jhLeoP%2BDg52Xb4rhyu1bqBS1IViu6pbTawt%2BtR5YSRLx3XCt3siAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKduoFvX3DeAEybWfAjEmiX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLAPWogO2yPuRuaGMeWXsVBtqQWcFREzD%2Fc4O2Tl93hBn%2Bnoz59kKFWYShIK4dCP%2FneTyQV9vLlVMYDovVwmF3bV2U%3D&product=jira&product=confluence)

Sign in as a site administrator, select a site with Jira and Confluence, and connect both products. Open a Jira software project and select **Pathway** in project navigation (look under **More** or **Add to navigation** if needed). The app uses your existing Jira and Confluence permissions. Use a project where you can create work items and a Confluence space where you can publish a sample page.

## Watch a requirement change

1. Choose an empty journey slot, **Choose example**, **E-commerce returns**, a writable space and a standard Jira work type. Select **Create or resume example** once. Setup creates four actual Jira items, a Confluence policy and four clearly marked fictional baseline observations. An interrupted setup resumes in the same slot.
2. Select **Self-service partial return**. Under **Edit example passage in Confluence**, change the partial-return window from 30 days to 14 and publish. This writes a new version of the actual Confluence page. You can also edit the page in Confluence and select **Refresh**.
3. Self-service and assisted partial returns become stale. Full returns and cancellation retain their recorded passes. Open **Verification plan**. The two affected branches share one 16-person-minute activity. Running their individual checks would total 24 person-minutes.
4. Choose **Review Jira task**, inspect the parent, choose a supported subtask type and confirm assignment. Open the linked task in Jira. On its issue view, open **Verification brief** under Apps.
5. After exercising the checks, open **Evidence**, select the shared activity and record each branch you observed. Include an execution URL and outcome. Refresh and inspect the current statuses and evidence history. A judge simulating a run should identify it as a fictional observation.

## Try your own work

Choose another empty slot. Enter a journey name and build, then **Connect a branch**. Search project work or enter a Jira key. Inspect related work, choose a Jira description or linked Confluence page, select a passage and confirm the expected customer outcome and team. Under **Configure → Define a check**, choose coverage, minutes, prerequisites and mandatory status. Use **Evidence → Import JSON run → Run format** for a template with the current obligation identifiers. An uncovered branch stays visible in the plan.

The alternate **SaaS data exports** example tracks download expiry, archive retention and audit events. Change the download lifetime to exercise two client paths while preserving the other clauses.

## Optional discovery and engineer access

Under **Configure → Context discovery settings**, a Jira administrator can enable Teamwork Graph after reviewing the site's included Rovo credits and billing settings. In **Connect a branch**, select **Discover with Teamwork Graph**. Confirm a returned item and its governing passage. The confirmed obligation shows the source of the project relationship. Jira search and manual entry are available on every installation.

For an external client, enable Pathway's tools in **Atlassian Administration → Apps → Sites → Connected apps → Pathway** and connect the client to `https://mcp.atlassian.com/forge/2691b859-35ab-4aa7-8704-dc398ea1c4d5`. Request a verification brief for a work item from your journey. The Jira issue panel provides the same read in the project.
