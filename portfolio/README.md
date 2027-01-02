# Artemii Novoselov’s site

The homepage and archive are live at [crimeacs.github.io](https://crimeacs.github.io/). This folder contains the source. The published files live on the repository’s `gh-pages` branch.

- `projects.json` drives the work page. Each compact project uses a 384 × 384 WebP from `assets/projects/`, named after its slug. The four sensor and model entries use the slugs in `lab_notes`. The illustrations and headings share a single link. Keep the larger featured images separate.
- `contributions.json` lists accepted changes to other people’s projects, shown on the homepage and on the work page after the featured projects. Add only merged or accepted work.
- `writing.json` indexes the articles, film entries, reading times, search terms, and project links. Slugs are stable URLs.
- `stories/` contains article bodies in HTML. The site template adds the headline, links, and suggested reading. The original-language posts and the accompanying notes are separate sections.
- `editions/` contains eight complete standalone articles. The site copies each edition intact so it can keep its own typography, diagrams, players, and controls. Its resources live under `assets/editions/`. The historical Sweat articles use their longer published revisions. The views chart uses the article’s data at publication.
- `episodes/` contains the original Fraud Files notes, transcripts, and references. These share the film slugs.
- `assets/journal/` contains project illustrations, release films, and media from the author’s public channel. The small interactive examples in `assets/stories.js` run entirely in the browser.
- `profile.json` contains the profile, education, talks, and recognitions. Give every experience and degree a `thumbnail` path to its square illustration. About and the CV reuse the Projects and Research covers where they match. These illustrations are hidden in print.
- `papers.json` contains the original publication metadata and the plain-English one-pagers.
- `assets/` contains the stylesheet, page scripts, fonts, and media. The typefaces use the included SIL Open Font Licenses.

From this directory, run `python3 build.py /path/to/new-output`. The output directory must be new. Preview it with `python3 -m http.server --directory /path/to/new-output` at http://localhost:8000.

The CV PDF is printed from `/cv/` with the site’s print stylesheet. After a CV update, regenerate `assets/artemii-novoselov-cv.pdf` before publishing. Paper explainers also have a print layout. The home and about pages use Artemii’s supplied portrait. The three optional video previews come from the corresponding projects. They play on intent and respect reduced motion and data saving preferences.

## Games and interactive experiments

The homepage and four articles share the instruments in `assets/lab/`. Switching tabs pauses sound and keeps the current round. Copy challenge copies a short result and a link to a fresh game. There are no accounts or server-side scores. The build includes their display data in each page and versions the scripts and styles by content. Expand opens a native dialog. Returning to the article preserves the experiment. Audio starts only with a user gesture.

- [Starlings](https://crimeacs.github.io/#flock) opens the homepage. It is a route puzzle inspired by the three birds in Starling. A fourth uses a color variant of the first bird. In `flight.js` each bit controls one switch between adjacent lanes. Hints select the first differing bit on a shortest path to a valid arrangement. The six levels have minimum solution lengths of 1, 2, 3, 3, 3 and 4. The flight puzzle uses its own rules. The separate replay uses the actual benchmark data.
- [Starling replay](https://crimeacs.github.io/#swarm) uses `assets/lab/starling.json`. The three builders and independent judge made 79 calls with 144,455 output tokens. A dot marks the last recorded second for each call. Its surrounding flock reflects output size. The five comparison snapshots come from the [Stage 2 benchmark](https://github.com/crimeacs/starling/blob/main/docs/benchmark-stage2-results.json). Comparison tokens include fresh inputs, cache writes and outputs. The three bird illustrations come from [Starling](https://github.com/crimeacs/starling/tree/main/ui/assets). See `assets/lab/LICENSE` and `NOTICE`.
- [Tabletop tap](https://crimeacs.github.io/#tabletop) gives one point for each guess within 2 cm. The default rings show exact distances computed from the known tap location. Only the player sees the rings. Play without rings to use the same inputs as the waveform matcher. The game uses eight held-out positions from [the accelerometer experiment](https://t.me/nn_for_science/2714). `assets/lab/locator.mjs` matches the complete recordings on their 0.5 ms time grid. It excludes every reference at the target position. `rounds.json` contains the three neighbors, predictions and display traces reduced to 180 peak-preserving bins. The baseline is separate from the model trained on simulated vibrations. `assets/tap-examples.json` retains the three full-length examples for exploration.
- [Beat2Bit](https://crimeacs.github.io/writing/beat2bit/#play) includes a five-round memory game at [Echo](https://crimeacs.github.io/#echo) with three sets of tunes. The final eight notes can open in the loop editor. The instrument uses six local synthesized voices at the prototype’s MIDI pitches. It accepts taps or keys 1–6 and uses no device sensors. Links encode the tempo and eight six-bit chord masks. The MIDI export holds one bar of 4/4 at 96 ticks per quarter note. It carries pitches, rests and tempo. Timbre depends on the receiving instrument.
- The [worker counter](https://crimeacs.github.io/writing/starling-flock-sizing/#worker-count) and [phrase checker](https://crimeacs.github.io/writing/the-validator-flagged-its-own-announcement/#try-it) in `assets/stories.js` are local illustrations. They never launch workers or submit text.

- [The four tests Codex was right to fail](https://crimeacs.github.io/writing/two-losing-plans/#route-replay) uses the [Starling route archive](https://github.com/crimeacs/starling/tree/main/bench/route-exchange) for X-n313-k71, seed 17, block 3. The display paths are rounded projections. The browser enumerates all 512 subsets using the nine measured savings and shared route IDs in `assets/lab/route-block.json`. Recheck the raw paths and distances with `exhaustive.mjs` in the Starling repository. The route replay now appears in an optional section. The filename example uses the rescore of the four saved outputs in `assets/lab/filename-checks.json`. Its first-letter rule is the only change to the benchmark grader. The homepage uses `filename-thumb.svg` and the article preview is a screenshot of the two rules.

## The Ridgecrest recording

[Pick the arrivals](https://crimeacs.github.io/#ridgecrest) without seeing the answers first. Compare the mean absolute timing error against the analyst’s two picks. The model score always uses all three channels. Replays change the crop of the same recording. Explore the model to test the effect of disabling a channel. Play on all three original 40 Hz traces in the [PhaseHunter example](https://github.com/crimeacs/PhaseHunter/blob/e4639aff45f2ed37766d2be9fe9ded80dbf01ccc/notebooks/PhaseHunter_intro.ipynb). The window at CI.WBS is 30 seconds, including both endpoints. Arrow keys move one sample at a time. An analyst marked the arrivals on HHZ and HHN at the same station. The display uses BHE, BHN and BHZ. See `assets/ridgecrest-ci-wbs.json` for the counts, reference times and sources.

For each nonempty channel combination, `assets/lab/phasehunter-estimates.json` holds 128 model outputs per phase and the peak of their smoothed distribution. The browser switches between precomputed estimates. `assets/lab/reproduce.py` includes instructions and checksums to reproduce the data with the [published STEAD weights](https://huggingface.co/crimeacs/PhaseHunter/tree/main/ckpts). All seven runs use one recording. Agreement among ensemble members alone does not establish calibration.

Credit to the [Southern California Seismic Network (Caltech/USGS)](https://doi.org/10.7914/SN/CI) and [Southern California Earthquake Data Center](https://doi.org/10.7909/C3WD3xH1).

## Search and sharing

Run `python3 audit.py /path/to/new-output` after the build. The audit uses Beautiful Soup 4 to check links, canonical URLs, the sitemap, feed, crawler access and structured data. The build itself uses the Python standard library.

- `discovery.py` generates page identity, breadcrumbs, profile, article, video and collection metadata. `scholar.py` gives the original publication and its summary separate IDs. Credit team work and external publishers in the visible byline too.
- `guides.json` contains the four reading guides and the links to the primary experiments. Update the comparison tables and caveats together. The refreshed archive appears under [writing](https://crimeacs.github.io/writing/#guides).
- `videos.json` holds release dates and measured lengths of hosted films. Add a row when publishing a video. Keep the first publication date distinct from the date of a later blog post.
- Keep the public Google verification tag in the homepage head and the public `indexnow.txt` ownership key in the build. The sitemap excludes redirects, the error page and two editions that credit other domains as canonical. Only notify IndexNow of changed public URLs after deployment. `llms.txt` is a human-readable directory of public links.

## Analytics

Every published page loads `assets/analytics.js`, which sends page views, session replays, web vitals and JavaScript errors to the PostHog project `crimeacs.github.io`. The build adds the script to each HTML file, including editions and redirects, using the public project token in `analytics.json`. Local previews on `localhost` send nothing. The script also records `article_read` (the reader reached the end and stayed 30 seconds), `article_shared`, `feed_clicked` and `outbound_click`. Replays mask what people type.

Card and list pictures use small WebP copies in `assets/thumbs/`. Run `python3 thumbs.py` (needs `cwebp`) after adding or changing an article picture, then commit the result. Without a thumbnail the build uses the original picture. Tracking starts after the page has loaded, so it does not delay reading.

The homepage lists the six newest articles from `writing.json`, newest first. The `cards` table in `build.py` only supplies a shorter headline, blurb and picture for an article.

## Public sources for Stripe

Use only public material for Stripe. Link technical descriptions and results to the relevant parts of [the risk study](https://stripe.dev/blog/training-llms-for-risk-assessment), [the follow-up on explanations](https://stripe.dev/blog/learning-from-explanations) or [the Stripe and AWS article](https://aws.amazon.com/blogs/machine-learning/production-grade-ai-agents-for-financial-compliance-lessons-from-stripe/). Keep personal contributions within what Artemii publicly described in his [risk](https://www.linkedin.com/posts/artemii-novoselov_fine-tuning-llms-for-risk-assessment-activity-7515819740825591808-NBb8) and [compliance](https://www.linkedin.com/posts/artemii-novoselov_production-grade-ai-agents-for-financial-activity-7478460381368147968-9Ug9) posts. Keep the bylines separate. Check the homepage, work, profile, reading guide, article metadata and feed when changing these entries. Reprint the CV from `/cv/` with print styles and verify the PDF links before rebuilding.
