# Artemii Novoselov’s site

The homepage and archive are live at [crimeacs.github.io](https://crimeacs.github.io/). This folder contains the source. The published files live on the repository’s `gh-pages` branch.

- `projects.json` drives the work page.
- `writing.json` indexes the articles, film entries, reading times, search terms, and project links. Slugs are stable URLs.
- `stories/` contains article bodies in HTML. The site template adds the headline, links, and suggested reading. The original-language posts and the accompanying notes are separate sections.
- `editions/` contains seven complete standalone articles. The site copies each edition intact so it can keep its own typography, diagrams, players, and controls. Its resources live under `assets/editions/`. The historical Sweat articles use their longer published revisions. The views chart uses the article’s data at publication.
- `episodes/` contains the original Fraud Files notes, transcripts, and references. These share the film slugs.
- `assets/journal/` contains project illustrations, release films, and media from the author’s public channel. The small interactive examples in `assets/stories.js` run entirely in the browser.
- `profile.json` contains the profile, education, talks, and recognitions.
- `papers.json` contains the original publication metadata and the plain-English one-pagers.
- `assets/` contains the stylesheet, page scripts, fonts, and media. The typefaces use the included SIL Open Font Licenses.

From this directory, run `python3 build.py /path/to/new-output`. The output directory must be new. Preview it with `python3 -m http.server --directory /path/to/new-output` at http://localhost:8000.

The CV PDF is printed from `/cv/` with the site’s print stylesheet. After a CV update, regenerate `assets/artemii-novoselov-cv.pdf` before publishing. Paper explainers also have a print layout. The home and about pages use Artemii’s supplied portrait. The three optional video previews come from the corresponding projects. They play on intent and respect reduced motion and data saving preferences.

## Interactive experiments

The home page opens on Starling. The other two views are linked directly at [Tabletop tap](https://crimeacs.github.io/#tabletop) and [Earthquake](https://crimeacs.github.io/#ridgecrest). The static HTML carries the diagrams. The controls in `assets/seismogram.js` switch examples and let readers inspect individual events.

- `assets/starling-session.json` gives an elapsed second and output token count per model call. Each point uses the last logged assistant event for that call, so a gap between dots is not a measurement of agent idle time. Counts match the [published Starling benchmark, Stage 2, arm z](https://github.com/crimeacs/starling/blob/main/docs/benchmark-stage2-results.json). There were 79 calls and 144,455 output tokens across three builders and an independent judge.
- `assets/tap-examples.json` contains three short recordings from [the tabletop experiment](https://t.me/nn_for_science/2714), one near each accelerometer. Each series uses a shared 0.5 millisecond grid. All three channels share an amplitude scale within a recording.
- `stories/beat2bit.html` is a new field note about a MacBook motion-sensing prototype. Its Web Audio sketch in `assets/stories.js` plays the prototype’s six input pitches using local oscillators, without hardware input or model inference.

## The Ridgecrest recording

The homepage plots the original 40 Hz vertical samples from the [PhaseHunter example](https://github.com/crimeacs/PhaseHunter/blob/e4639aff45f2ed37766d2be9fe9ded80dbf01ccc/notebooks/PhaseHunter_intro.ipynb). The 30-second window at station CI.WBS includes both endpoints. The build script draws the waveform as an inline SVG. The slider in `assets/seismogram.js` moves one sample at a time.

The P and S marks were picked by a human analyst on HHZ and HHN at the same station. See `assets/ridgecrest-ci-wbs.json` for exact times, channels, source links, and the three raw traces. Credit to the [Southern California Seismic Network (Caltech/USGS)](https://doi.org/10.7914/SN/CI) and the [Southern California Earthquake Data Center](https://doi.org/10.7909/C3WD3xH1).
