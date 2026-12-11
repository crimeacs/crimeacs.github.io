# Artemii Novoselov’s site

The homepage and archive are live at [crimeacs.github.io](https://crimeacs.github.io/). This folder contains the source. The published files live on the repository’s `gh-pages` branch.

- `projects.json` drives the work page.
- `writing.json` contains articles, original source links, and films.
- `profile.json` contains the profile, education, talks, and recognitions.
- `papers.json` contains the original publication metadata and the plain-English one-pagers.
- `assets/` contains the stylesheet, page scripts, fonts, and media. The typefaces use the included SIL Open Font Licenses.

From this directory, run `python3 build.py /path/to/new-output`. The output directory must be new. Preview it with `python3 -m http.server --directory /path/to/new-output` at http://localhost:8000.

The CV PDF is printed from `/cv/` with the site’s print stylesheet. After a CV update, regenerate `assets/artemii-novoselov-cv.pdf` before publishing. Paper explainers also have a print layout. The home illustration was made with ImageGen. Project and film images derive from the work represented on the corresponding page.
