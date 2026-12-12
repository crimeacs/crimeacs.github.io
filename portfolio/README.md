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

The CV PDF is printed from `/cv/` with the site’s print stylesheet. After a CV update, regenerate `assets/artemii-novoselov-cv.pdf` before publishing. Paper explainers also have a print layout. The home illustration was made with ImageGen. Project and film images derive from the work represented on the corresponding page.
