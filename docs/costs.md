# Operating costs

## December 1 release check

The Pathway developer console displayed **USD 0 total charge and USD 0 forecasted charge** at inspection. It showed 42.6955 GB-seconds of compute, 0.0002 GB of key-value reads, 0.0002 GB of writes and zero Forge LLM input or output credits. Console reporting can lag recent requests. [App usage and charges](https://developer.atlassian.com/console/myapps/2691b859-35ab-4aa7-8704-dc398ea1c4d5/usage)

## Observed on November 30, 2026

The Forge Developer Console showed the following. Atlassian says its usage view can lag by one hour. Figures include earlier activity within the displayed billing period.

| App | Function compute | Current charges | Forecast charges |
| --- | ---: | ---: | ---: |
| Pathway | 19.8243 GB-seconds | USD 0 | USD 0 |
| Revisit | 77.5308 GB-seconds | USD 0 | USD 0 |
| Roundtrip | 32.3925 GB-seconds | USD 0 | USD 0 |

Pathway showed 0.0001 GB each for key-value reads and writes, 0 GB of logged data at dashboard precision and zero Forge LLM credits. Developer billing showed USD 0 for each app's next hosting charge. Each Forge application receives its own monthly allowance, aggregated across installations. The relevant included meters are 200,000 GB-seconds of compute, 0.1 GB of key-value reads, 0.1 GB of writes and 1 GB of logs. [Forge platform pricing](https://developer.atlassian.com/platform/forge/forge-platform-pricing/)

The Codegeist organization's Rovo dashboard showed 0 of 187,000 included credits at inspection and pay-as-you-go disabled. Atlassian schedules expanded Rovo billing for December 3. Its published classification puts single-product context lookups in the free group. Pathway uses Jira project membership from the Graph and regular product REST for passages. The MCP brief calls the same REST and storage code, with no inference or additional graph query. Atlassian does not publish a dedicated rate for Pathway's custom MCP action. Check the installing organization's settings and subsequent meter before forecasting its credit usage. [Rovo credit classification](https://support.atlassian.com/rovo/docs/rovo-usage-limits/) · [Organization spending controls](https://support.atlassian.com/subscriptions-and-billing/docs/manage-pay-as-you-go-usage-for-a-meter/)

## Judge workload estimate

One illustrative visit includes 60 invocations, a four-branch demo, two discoveries and a handful of evidence or task writes. Assume 3 seconds per invocation at 256 MB, 12 KB of metered reads and 5 KB of writes per invocation on average. These are sizing assumptions. They include small counters. Actual storage charges depend on the size and implementation of the operations.

| Visits in one billing month | Compute | Key-value reads | Key-value writes |
| ---: | ---: | ---: | ---: |
| 1 | 45 GB-seconds | 0.72 MB | 0.30 MB |
| 10 | 450 GB-seconds | 7.2 MB | 3 MB |
| 50 | 2,250 GB-seconds | 36 MB | 15 MB |

These scenarios project USD 0 in Forge usage charges at the published allowances and listed inputs. A typical four-branch refresh with one shared page uses seven Jira/Confluence reads (project, site origin, four issues and one page), plus one read per linked subtask. A 60-invocation visit averaging eight product calls would make roughly 480 requests. At an illustrative 8 KB per response that is about 3.8 MB of internal response payloads per visit, plus the Custom UI assets. At 1 KB of runtime logs per invocation, 50 visits would produce about 3 MB. The implementation sends no source data to an external backend. These are workload estimates, not provider meter readings.

## Controls and remaining exposure

Forge state is installation-scoped. Pathway enforces 600 accepted operations and 32 opt-in graph discoveries per installation per UTC calendar month. It limits concurrent source requests, reads one bounded project page at a time and reuses source reads within each invocation. Per-user discovery receipts expire after 15 minutes. There is no background poller or paid inference. At the limit requests return a quota message. Declined requests can still consume some platform resources.

Application limits reduce exposure but cannot guarantee an account-wide ₹0 ceiling. At 85 KB per workspace read, 600 single reads on two installations alone could exceed 0.1 GB before rounding, and MCP may inspect several slots. Newly installed sites add consumption to the app owner's Forge meters. Monitor **Developer Console → Usage and charges**. The operator can pause accepted requests by setting `PATHWAY_PAUSED=1` for the Forge environment and redeploying. Disable sharing to stop new installs if necessary. Billing consent for registration was authorized by the app owner. No paid upgrade, new payment method or overage switch was needed for these acceptance runs.

Registration used the developer terms approved by the owner. [Atlassian Developer Terms](https://developer.atlassian.com/platform/marketplace/atlassian-developer-terms/)
