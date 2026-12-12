# Inspect the teaching exercise

These are checks you can perform on the standalone interface in [index.html](index.html). They describe expected behavior and expected values for its fictional fixtures. Record your own results; this checklist does not establish that a reader's implementation has passed them.

## Open it without a setup step

- [ ] Extract the entire ZIP, then open `index.html` directly. It should work from a `file://` address without installing packages, starting a server or supplying credentials.
- [ ] Disconnect from the network and reload. The interface, its 12 fictional films and two account choices should remain usable.
- [ ] Inspect [sample-data.json](sample-data.json) and [expected-results.json](expected-results.json). Check that the sample names and measurements are fictional teaching data. The fixtures are also inlined in the HTML; the page does not need to fetch the JSON file.

## Follow one task through the interface

- [ ] Search for part of a visible film title. The matching collection should narrow; clearing the search should restore it.
- [ ] Start with all accounts selected and the table active. Compare one measurement down its column. Each film should occupy a row with the same fields aligned beneath the headings.
- [ ] Switch to Grid. At 1440px desktop width, this alternative should show six columns. Compare the same measurement across the cards, then return to Table.
- [ ] Choose an account, sort the results and change the layout. Inspect the results after each change.
- [ ] Open a film, then return to the collection. Search, account, sort and layout choices should be preserved in memory. Refreshing the page should reset them, including restoring the table layout; this exercise does not store those choices across reloads.
- [ ] Change to the other account. A metric supplied by one account should not silently appear as the other account's measurement.
- [ ] Reduce the browser width. Confirm that titles, controls, values and their meanings remain readable, and that the selected layout can still be used.

## Check the calculations, including their inputs

Use the fixture containing a **52-second film**, **14.4 seconds average watch**, **three shares** and **1,440 paired views**.

| Measurement | Calculation | Expected display |
| --- | --- | --- |
| Average fraction watched | `14.4 / 52 × 100` | **27.7%** |
| Shares per 1,000 paired views | `3 / 1440 × 1000` | **2.08** |
| Zero shares with a valid positive denominator | `0 / paired views × 1000` | **0.00** |
| Signed counter change | `1438 − 1440` | **−2** |

- [ ] Check the units beside the share rate: **per 1,000 views**. The value `2.08` is not a percentage.
- [ ] Find the newer views reading of **1,600**. Confirm that it does not replace the **1,440** denominator paired with the three shares. The share rate should remain **2.08**, rather than being recomputed from independently refreshed fields.
- [ ] Inspect the capture times for those inputs. The newer total and the paired rate should disclose the source times relevant to each value.
- [ ] Confirm that the average fraction watched is not labeled as the share of people who finished. An average and a completion rate describe different things.
- [ ] Inspect the counter sequence **1,440 → 1,438**. The change should remain **−2**, rather than being clamped to zero.
- [ ] Confirm that a first counter reading supplies a baseline. It cannot establish how much the counter increased before that reading.

## Tell four metric states apart

- [ ] **Zero:** a recorded zero is shown as a value. A share rate with zero shares and a valid positive denominator can display **0.00**.
- [ ] **Missing:** an absent input is shown as unavailable or missing, with no invented numerical result.
- [ ] **Unsupported:** an account or provider that does not report a metric is identified as unsupported. Waiting or refreshing should not be presented as a guaranteed way to obtain it.
- [ ] **Pending:** a film that has not reached the 48-hour checkpoint is shown as pending for that comparison. Its latest measurements may still be available.
- [ ] Inspect each state's explanation. You should be able to tell why a number is absent without guessing from an empty cell or a color alone.

## Inspect a moment and its context

- [ ] Reach the retention slider with the keyboard. Use its arrow controls to move the selected moment.
- [ ] Confirm that the selected time and retention value update together and remain understandable without relying only on the plotted shape.
- [ ] Inspect the source or capture information associated with the measurement. A nearby timestamp should describe the relevant field rather than imply that every field refreshed together.
- [ ] Expand and collapse the compact playback placeholder. The statistics should remain the main workspace.
- [ ] Confirm that the placeholder is labeled as a teaching aid. It does not contain the private production film or establish real playback or seek accuracy.

## Check that standalone use sends no telemetry

- [ ] Open the browser's developer tools and its Network panel. Clear recorded requests, reload the local exercise, then use its search, filters, sort, detail view, retention slider and layout controls.
- [ ] Confirm that these actions make no HTTP or HTTPS requests. Local `file://` reads may appear. Opening an external documentation link is a separate navigation.
- [ ] Inspect the source for external scripts, analytics initialization or outbound requests. The standalone exercise should not send events, load remote tracking code or require a remote data service.
- [ ] Close the network connection and repeat the main task. Check that offline behavior remains intact.

## Use the checklist on your own implementation

Replace the fictional cases with inputs appropriate to your product. Keep the expected result with each check, including the units and the state it exercises. Record the browser or application version, screen size, result and any failure you found.

The kit's interface is a small teaching example. Passing its checks does not establish that a separate application, production data connection or release is verified. Use [the reusable prompts](prompts.md) to carry the method into your own work, and consult [the attachment map](attachments.md) before reusing [the historical prompts](prompts/original/).
