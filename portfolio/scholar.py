"""Bibliographic nodes for the works discussed on the research pages."""

import re


def _authors(byline, author_id):
    # papers.json uses display order and spells out the final conjunction.
    result = []
    for name in re.split(r", (?:and )?| and ", byline):
        if name == "Artemii Novoselov":
            result.append({"@type": "Person", "@id": author_id, "name": name})
        elif name == "the AlpArray Working Group":
            result.append({"@type": "Organization", "name": "AlpArray Working Group"})
        else:
            result.append({"@type": "Person", "name": name})
    return result


def scholar(paper, canonical_url, author_id):
    """Return the original work for an explainer's 'about' or 'citation' field."""
    slug, kind = paper["slug"], paper["type"]
    sources = dict(paper["sources"])
    source = paper["sources"][0][1]
    if slug == "this-earthquake-doesnt-exist":
        source = sources["University of Vienna publication record"]

    work = {
        "@id": canonical_url + "#publication",
        "@type": "ScholarlyArticle",
        "name": paper["title"],
        "author": _authors(paper["authors"], author_id),
        "genre": kind,
        "datePublished": str(paper["year"]),
        "url": source,
    }
    if kind.endswith("thesis"):
        work["@type"] = "Thesis"
        work["sourceOrganization"] = {"@type": "CollegeOrUniversity", "name": paper["venue"]}
        if kind == "Doctoral thesis":
            # A faculty list documents the defence. It isn't the thesis URL.
            work["subjectOf"] = {"@type": "WebPage", "url": work.pop("url")}
    elif kind == "Technical report":
        work["@type"] = "Report"
    elif kind == "Journal article":
        work["isPartOf"] = {"@type": "Periodical", "name": paper["venue"]}
    elif kind == "Conference paper":
        work["isPartOf"] = {"@type": "CreativeWork", "name": paper["venue"]}
    else:
        work["publication"] = {"@type": "PublicationEvent", "name": paper["venue"]}

    # Only the primary URL or a dedicated DOI entry can identify this work.
    # References to other papers and datasets may carry unrelated DOIs.
    target = sources.get("DOI", source)
    doi = None
    if target.startswith("https://doi.org/"):
        doi = target.removeprefix("https://doi.org/")
    if doi:
        work["identifier"] = {"@type": "PropertyValue", "propertyID": "DOI", "value": doi}
        if source != "https://doi.org/" + doi:
            work["sameAs"] = "https://doi.org/" + doi

    if slug == "barrandian-devonian-source-rocks":
        work["inLanguage"] = "ru"
        work["alternateName"] = (
            "Нефтегазоматеринский потенциал среднедевонских отложений "
            "(на примере отложений Баррандова синклинория, Чехия)"
        )

    # citation_* meta tags would misidentify the one-pager as a copy of the paper.
    return work, ""
