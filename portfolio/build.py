"""Build the public portfolio into a new output directory with Python 3."""
from datetime import date
from html import escape
from pathlib import Path
from shutil import copy2, copytree
from sys import argv
import json
import re
import xml.etree.ElementTree as ET

SOURCE = Path(__file__).resolve().parent
OUT = Path(argv[1]).resolve()
URL = "https://crimeacs.github.io"
NAME = "Artemii Novoselov"
PROFILE = "Machine learning engineer, founder, and former Stanford geophysics researcher."
GITHUB = "https://github.com/crimeacs"
LINKEDIN = "https://www.linkedin.com/in/artemii-novoselov/"
TELEGRAM = "https://t.me/nn_for_science"
NAV = [("Work", "/work/"), ("Writing", "/writing/"), ("Research", "/research/"), ("About", "/about/"), ("GitHub", GITHUB)]
FOOT = [("GitHub", GITHUB), ("LinkedIn", LINKEDIN), ("Telegram", TELEGRAM), ("RSS", "/feed.xml")]
ROUTES = []
COVER = "/assets/coast.webp"

def load(name):
    return json.loads((SOURCE / name).read_text())

def link(label, href, css=""):
    class_attr = f' class="{css}"' if css else ""
    return f'<a{class_attr} href="{escape(href)}">{escape(label)}</a>'

def links(items):
    return '<div class="link-row">' + "".join(link(label, url) for label, url in items) + '</div>'

def img(src, alt="", attrs=""):
    return f'<img src="{escape(src)}" alt="{escape(alt)}" {attrs}>'

def page(title, route, desc, main, *, active="", image="/assets/social.jpg", script="", kind="website", schema=None):
    full_title = f"{title} · {NAME}" if title else NAME
    active = active or route
    nav = "".join(
        f'<a href="{href}"' + (' aria-current="page"' if href == active else '') + f'>{label}</a>'
        for label, href in NAV
    )
    social_image = URL + image if image.startswith("/") else image
    serialized = json.dumps(schema).replace("<", "\\u003c")
    structured = f'<script type="application/ld+json">{serialized}</script>' if schema else ""
    document = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(full_title)}</title>
<meta name="description" content="{escape(desc)}">
<link rel="canonical" href="{URL}{route}">
<meta property="og:title" content="{escape(full_title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:type" content="{kind}">
<meta property="og:url" content="{URL}{route}">
<meta property="og:image" content="{escape(social_image)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css">
<link rel="alternate" type="application/atom+xml" title="{NAME} · Writing" href="/feed.xml">
{structured}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="wrap site-header">
{link(NAME, "/", "wordmark")}
<nav aria-label="Main">{nav}</nav>
</header>
<main id="main">
{main}
</main>
<footer class="site-footer wrap">
{link(NAME, "/", "wordmark")}
{links(FOOT)}
</footer>
{f'<script src="{script}" defer></script>' if script else ''}
</body>
</html>
"""
    write(route, document)
    ROUTES.append(route)

def write(route, content):
    target = OUT / route.lstrip("/")
    if route.endswith("/"):
        target = target / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content)

def intro(title, desc, extra=""):
    return f'<header class="page-intro"><h1>{escape(title)}</h1><p>{escape(desc)}</p>{extra}</header>'

def section(title, body, *, more=None, css="", anchor=""):
    more_link = link(*more) if more else ""
    anchor_attr = f' id="{anchor}"' if anchor else ""
    return f'<section class="section {css}"{anchor_attr}><div class="section-heading"><h2>{escape(title)}</h2>{more_link}</div>{body}</section>'

def resources(entry):
    repo = next((href for _,href in entry.get("links",[]) if href.startswith(GITHUB + "/") and len(href.strip("/").split("/")) == 5), None)
    actions = [("GitHub", repo)] if repo else []
    if entry.get("edition") and not repo:
        actions.append(("Read the illustrated article", article_url(entry)))
    elif entry.get("source") and not repo:
        actions.append(("Original post",entry["source"]))
    return links(actions) if actions else ""

def index(items):
    rows = []
    for entry in items:
        context = date.fromisoformat(entry["date"]).strftime("%b %d, %Y").replace(" 0", " ") if entry.get("date") else ""
        time = f'<time datetime="{entry["date"]}">{context}</time>' if context else ""
        if entry.get("language") == "ru":
            time += '<span class="sr-only">Original in Russian</span>'
        minutes = max(1, round(entry["words"]/220))
        artwork = entry.get("social", "")
        preview = (f'<a href="{article_url(entry)}" class="journal-art" aria-hidden="true" tabindex="-1">'
                   + img(artwork, "", 'loading="lazy" decoding="async"') + '</a>') if artwork else ""
        rows.append(f"""<li data-entry data-topic="{escape(entry['topic'])}" data-tags="{entry['slug'].replace('-',' ')} {escape(entry.get('keywords',''))}">
<div class="index-row">
<div class="index-date">{time}<span>{minutes} min read</span>{preview}</div>
<div class="index-main">{link(entry["title"], article_url(entry), "index-title")}<p>{escape(entry["summary"])}</p>{resources(entry)}</div>
<div class="topic">{escape(entry["topic"])}</div>
</div></li>""")
    return '<ul class="index">' + "\n".join(rows) + "</ul>"

def article_url(entry):
    return f'/writing/{entry["slug"]}/'

def row_gallery(title, text, img_url, target, actions, *, heading="h2", alt=""):
    preview = (f'<a class="media-preview" href="{escape(target)}" aria-label="{escape(title)}">'
               + img(img_url, alt, 'loading="lazy" decoding="async"') + '</a>') if img_url else ""
    return f"""<article class="gallery-card">{preview}
<{heading}>{link(title, target, "grid-title")}</{heading}><p>{escape(text)}</p>
{links(actions) if actions else ""}
</article>"""

def role_rows(items, *, roles=True):
    rows = []
    for item in items:
        trail = [("Source", item["url"])] if item.get("url") and roles else []
        trail.extend((label, item[key]) for key, label in [("code", "Code"), ("video", "Watch talk")] if item.get(key))
        title = escape(item["organization"]) if roles else link(item["title"], item["url"], "grid-title")
        detail = item["title"] if roles else item["venue"]
        rows.append(f"""<li>
<span class="meta">{escape(str(item["period"] if roles else item["year"]))}</span>
<div><h3>{title}</h3><strong>{escape(detail)}</strong><p>{escape(item["summary"])}</p>
{links(trail) if trail else ''}</div></li>""")
    return '<ul class="ledger">' + "\n".join(rows) + "</ul>"

def article(entry, related):
    if entry.get("edition"):
        route = article_url(entry)
        copytree(SOURCE / "editions" / entry["slug"], OUT / route.lstrip("/"))
        ROUTES.append(route)
        return
    body = (SOURCE / "stories" / (entry["slug"] + ".html")).read_text()
    source_links = entry.get("sources", [])
    notes = '<div class="entry-end"><h2>Sources and further reading</h2><ul>' + "".join(
        f'<li>{link(label, href)}</li>' for label, href in source_links
    ) + '</ul></div>' if source_links else ""
    more = '<div class="entry-end"><h2>Keep reading</h2><ul>' + "".join(
        f'<li>{link(item["title"], article_url(item))}</li>' for item in related
    ) + '</ul></div>' if related else ""
    time = f'<time datetime="{entry["date"]}">{entry["date"]}</time>' if entry.get("date") else ""
    byline = entry.get("credit", NAME)
    main = f"""<article class="wrap entry story">
<header class="entry-head">
{link("All writing", "/writing/", "entry-back")}
<p class="topic">{escape(entry["topic"])}</p><h1>{escape(entry["title"])}</h1>
<p class="standfirst">{escape(entry["summary"])}</p>
<div class="meta"><span>{escape(byline)}</span>{time}<span>{max(1,round(entry['words']/220))} min read</span></div>
{links(entry['links'])}
</header>
<div class="article-body">{body}{notes}{more}</div>
</article>"""
    data = {"@context": "https://schema.org", "@type": "Article", "headline": entry["title"], "url": URL + article_url(entry)}
    if entry.get("date"):
        data["datePublished"] = entry["date"]
    page(entry["title"], article_url(entry), entry["summary"], main, active="/writing/", kind="article", image=entry.get("social","/assets/social.jpg"), schema=data, script="/assets/stories.js")

def paper_url(paper):
    return f'/research/{paper["slug"]}/'

def paper_rows(papers):
    rows = []
    for paper in papers:
        original_label, original = paper["sources"][0]
        rows.append(f"""<li><span class="meta">{paper["year"]}</span>
<div><h3>{link(paper["plainTitle"], paper_url(paper), "grid-title")}</h3>
<p class="reference-title">{escape(paper["title"])}</p>
<p>{escape(paper["summary"])}</p>
<p class="topic">{escape(paper["venue"])} · {escape(paper["type"])}</p>
{links([("Read the one-pager", paper_url(paper)), (original_label, original)])}
</div></li>""")
    return '<ul class="ledger papers">' + "\n".join(rows) + "</ul>"

def paper_page(paper):
    sources = "".join(f'<li>{link(label, url)}</li>' for label, url in paper["sources"])
    metadata = " · ".join([str(paper["year"]), paper["type"], paper["venue"]])
    main = f"""<article class="wrap entry paper">
<header class="entry-head">
{link("All research", "/research/", "entry-back no-print")}
<p class="topic">{escape(metadata)}</p>
<h1>{escape(paper["plainTitle"])}</h1>
<p class="standfirst">{escape(paper["summary"])}</p>
<div class="paper-reference">
<cite>{escape(paper["title"])}</cite>
<p>{escape(paper["authors"])}</p>
</div>
<button class="print-action no-print" type="button" hidden>Print one-pager</button>
</header>
<div class="article-body">{paper["body"]}
<section class="entry-end"><h2>Original sources</h2><ul>{sources}</ul></section>
</div></article>"""
    page(paper["plainTitle"], paper_url(paper), paper["summary"], main, active="/research/", script="/assets/print.js")

def video_card(film, heading="h2"):
    actions = []
    if film.get("youtube"):
        actions.append(("Watch on YouTube", film["youtube"]))
    if film.get("video"):
        actions.append(("Watch here", f"/films/{film['slug']}/"))
    actions.append((film.get("linkLabel", "Film and source notes"), film["url"]))
    if not film.get("episode") and not film["url"].startswith("/writing/"):
        actions.append(("Read the story", "/writing/" + film["article"] + "/"))
    target = film["url"] if film.get("episode") else actions[0][1]
    return row_gallery(film["title"], film["summary"], film.get("poster"), target, actions, heading=heading)

def film_page(film, story):
    actions = [(story["title"], article_url(story))]
    if film.get("repo"):
        actions.append(("GitHub",film["repo"]))
    if film.get("episode"):
        body = (SOURCE / "episodes" / (film["slug"] + ".html")).read_text()
        body = re.sub(r'<p><a [^>]*>Watch the original short on YouTube</a></p>', '', body)
        body = body.replace("<table>", '<div class="table-scroll" tabindex="0"><table>').replace("</table>", "</table></div>")
        page(film["title"],film["url"],film["summary"],f"""
        <article class="wrap entry story"><header class="entry-head">{link("All episodes","/films/#fraud-files","entry-back")}
        <p class="topic">Sweat AI · Fraud Files</p><h1>{escape(film["title"])}</h1>
        <p class="standfirst">{escape(film["summary"])}</p>
        {links([("Watch on YouTube",film["youtube"]),("How the films were made",article_url(story))])}</header>
        <div class="article-body"><figure class="episode-poster"><a href="{film["youtube"]}">
        {img(film["poster"],"Watch " + film["title"] + " on YouTube")}</a></figure>{body}</div></article>""",
        active="/work/", image=film["poster"], kind="article")
        return
    track = ""
    if film.get("captionsLocal"):
        track = f'<track kind="captions" srclang="en" label="English" src="{escape(film["captionsLocal"])}">'
    page(film["title"], f'/films/{film["slug"]}/', film["summary"], f"""
    <div class="wrap entry"><div class="entry-head">{link("All films", "/films/", "entry-back")}
    <h1>{escape(film["title"])}</h1><p class="standfirst">{escape(film["summary"])}</p>
    {links(actions)}</div>
    <figure class="entry-lead">
    <video controls playsinline preload="none" {'poster="' + escape(film["poster"]) + '"' if film.get("poster") else ""} aria-label="{escape(film["title"])}">
    <source src="{escape(film["video"])}" type="video/mp4">{track}
    {link("Open the video file", film["video"])}
    </video>
    </figure><div class="article-body">{links(([("Original publication", film["url"])] if not film["url"].startswith("/writing/") else []) + [("Open video file", film["video"])])}
    </div></div>""", active="/work/", image=film.get("poster") or COVER)

def aliases():
    for old, (new, label) in {
        "/resume/": ("/cv/", "CV"), "/projects/": ("/work/", "Work"),
        "/contact/": ("/about/#contact", "Contact"), "/stats/": ("/about/", "About"),
        "/msu.ai/": ("/about/#experience", "Teaching and experience"), "/blog/": ("/writing/", "Writing"),
        "/200.html": ("/", NAME),
    }.items():
        write(old, f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{label} · {NAME}</title><link rel="canonical" href="{URL}{new}"><meta http-equiv="refresh" content="0; url={new}"><link rel="stylesheet" href="/assets/site.css"></head><body><main class="wrap page-intro"><h1>{label}</h1><p>{link("Continue to " + label, new)}</p></main></body></html>''')

def feeds(articles):
    atom = "http://www.w3.org/2005/Atom"
    ET.register_namespace("", atom)
    feed = ET.Element(f"{{{atom}}}feed")
    tag = lambda elem, name, value: setattr(ET.SubElement(elem, f"{{{atom}}}{name}"), "text", value)
    tag(feed, "title", f"{NAME} · Writing")
    tag(feed, "id", URL + "/writing/")
    dated = [entry for entry in articles if entry.get("date")]
    tag(feed, "updated", dated[0]["date"] + "T12:00:00Z")
    ET.SubElement(feed, f"{{{atom}}}link", {"href": URL + "/feed.xml", "rel": "self"})
    ET.SubElement(feed, f"{{{atom}}}link", {"href": URL + "/writing/"})
    tag(ET.SubElement(feed, f"{{{atom}}}author"), "name", NAME)
    for entry in dated:
        node = ET.SubElement(feed, f"{{{atom}}}entry")
        article_href = URL + article_url(entry)
        tag(node, "id", article_href)
        tag(node, "title", entry["title"])
        tag(node, "updated", entry["date"] + "T12:00:00Z")
        tag(node, "summary", entry["summary"])
        ET.SubElement(node, f"{{{atom}}}link", {"href": article_href})
    ET.ElementTree(feed).write(OUT / "feed.xml", encoding="utf-8", xml_declaration=True)
    write("/sitemap.xml", '<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(
        f"<url><loc>{URL}{route}</loc></url>" for route in ROUTES if route != "/404.html"
    ) + "</urlset>")
    write("/robots.txt", f"User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n")

def main():
    OUT.mkdir(parents=True, exist_ok=False)
    copytree(SOURCE / "assets", OUT / "assets", ignore=lambda _, names: {"artemii-legacy.jpg"} if "artemii-legacy.jpg" in names else set())
    (OUT / "images").mkdir()
    copy2(SOURCE / "assets" / "artemii-legacy.jpg", OUT / "images" / "me.jpg")
    (OUT / ".nojekyll").touch()
    profile = load("profile.json")
    works = load("projects.json")
    archive = load("writing.json")
    articles = sorted(archive["articles"], key=lambda entry: entry.get("date") or "", reverse=True)
    films = archive["films"]
    assert len({item["slug"] for item in articles}) == len(articles)
    assert len({item["slug"] for item in films}) == len(films)
    assert all(re.fullmatch(r"[a-z0-9-]+", item["slug"]) for item in [*articles, *films])

    hero = f"""<section class="hero wrap">
    <div><h1><span>Artemii</span><span>Novoselov</span></h1>
    <p><span>I build AI products and open-source tools.</span> <span>I started out studying how earthquakes work.</span></p>
    {links([("Explore the work", "/work/"), ("Read the journal", "/writing/")])}
    </div>
    {img(COVER, "Illustration of coastal headlands in marine fog", 'class="hero-art" width="940" height="1175" srcset="/assets/coast-small.webp 480w, /assets/coast.webp 940w" sizes="(max-width:700px) 95vw, 31vw" fetchpriority="high"')}
    </section>"""
    cards = '<div class="work-grid">' + "".join(
        f'<article class="work-card"><h3>{link(work["name"], "/work/#" + work["slug"])}</h3><p>{escape(work["short"])}</p>{links([("GitHub" if url.startswith(GITHUB) else label, url) for label,url in work["links"][:2]])}</article>'
        for work in works[:3]
    ) + '</div>'
    feature = [next(item for item in articles if item["slug"] == slug) for slug in archive["featured"] if any(item["slug"] == slug for item in articles)]
    if not feature:
        feature = articles[:4]
    movie = films[0]
    film_intro = f"""<section class="film-section"><div class="film-feature wrap"><div>
    <div class="section-heading"><h2>Films</h2></div>
    <p>Clay shorts about financial fraud, product demos built from real footage, and a short film about riding a swarm of coding agents.</p>
    {links([("Browse films", "/films/"), ("Read how the clay films were made", "/writing/twelve-ai-clay-films/")])}
    </div><a class="media-preview" href="/films/" aria-label="Explore the film archive">{img(movie["poster"], "", 'loading="lazy" decoding="async"')}</a>
    </div></section>"""
    home = hero + '<div class="wrap">' + section("Selected work", cards, more=("All projects", "/work/")) + section(
        "From the journal", index(feature), more=("All writing", "/writing/")
    ) + "</div>" + film_intro
    person = {"@context": "https://schema.org", "@type": "Person", "name": NAME, "url": URL, "description": PROFILE, "image": URL + "/assets/artemii.webp",
              "sameAs": [GITHUB, LINKEDIN, TELEGRAM, "https://orcid.org/0000-0002-4079-0807"]}
    page("", "/", PROFILE, home, schema=person)

    tabs = ["All", "Engineering", "Product", "Film", "Research"]
    filters = "".join(f'<button type="button" data-topic="{topic}" aria-pressed="{str(topic == "All").lower()}">{topic}</button>' for topic in tabs)
    controls = f"""<div class="journal-controls" data-journal-controls hidden>
    <div class="filters" role="group" aria-label="Filter by topic">{filters}</div>
    <label class="search"><span class="sr-only">Search writing</span><input type="search" placeholder="Search writing"><span class="search-icon" aria-hidden="true"></span></label>
    </div><p class="sr-only" data-status role="status"></p>"""
    journal_desc = "Experiments with coding agents, films made one shot at a time, and the occasional detour into wave physics."
    journal = '<div class="wrap">' + intro("Writing", journal_desc, links([("Film archive", "/films/"), ("Open-source projects", GITHUB), ("Telegram in Russian", TELEGRAM), ("RSS", "/feed.xml")])) + controls + index(articles)
    journal += '<p class="empty" data-empty hidden>No entries match your search.</p>'
    if archive.get("elsewhere"):
        external = '<ul>' + "".join(f'<li>{link(label, href)}</li>' for label, href in archive["elsewhere"]) + '</ul>'
        journal += section("More from the archive", external, css="archive-elsewhere")
    journal += "</div>"
    page("Writing", "/writing/", journal_desc, journal, script="/assets/journal.js")
    by_slug = {entry["slug"]:entry for entry in articles}
    groups = [
        ["swarm-riding-for-dummies", "swarm-riding-for-dummies-deep-dive", "starling-benchmarks", "starling-flock-sizing"],
        ["openpetcam-finds-the-dog", "a-room-in-four-dimensions", "a-robot-that-picks-up-toys"],
        ["product-demo-director", "making-our-claymation-ad", "our-puppet-studio-on-modal"],
        ["source-linked-knowledge-graphs","memory-engineering","auto-improve","the-validator-flagged-its-own-announcement"],
        ["chappe","meta-graph-cli","predicting-hacker-news","auto-improve"],
        ["stripe-compliance-agents","fine-tuning-for-risk-assessment","from-geophysics-to-ai"],
        ["tech-week-event-search","funnel-tech-week","conversion-audit","from-mobbin-to-a-working-dashboard"],
        ["localizing-a-tap","phasehunter","how-i-started-with-python","from-geophysics-to-ai"],
    ]
    for entry in articles:
        neighbors = [key for group in groups if entry["slug"] in group for key in group if key in by_slug and key != entry["slug"]]
        related = [by_slug[key] for key in dict.fromkeys(neighbors)][:3]
        article(entry, related)

    work_desc = "Applied AI, tools for developers, and experiments that made it out of the workshop."
    featured_projects, other_projects = works[:4], works[4:]
    tiles = []
    for item in featured_projects:
        tile = row_gallery(item["name"], item["description"], item.get("cover"), item["links"][0][1], item["links"], alt=item.get("alt", ""))
        tiles.append(tile.replace('class="gallery-card"', f'class="gallery-card" id="{item["slug"]}"', 1))
    others = [row_gallery(item["name"], item["description"], None, item["links"][0][1], item["links"], heading="h3") for item in other_projects]
    work = '<div class="wrap">' + intro("Work", work_desc, links([("Film archive", "/films/"), ("GitHub", GITHUB)]))
    work += '<section class="gallery" aria-label="Featured projects">' + "".join(tiles) + '</section>'
    work += section("More open-source work", '<div class="gallery compact">' + "".join(others) + '</div>') + '</div>'
    page("Work", "/work/", work_desc, work)

    film_desc = "Project films, Sweat AI’s claymation experiments, and the complete Fraud Files series."
    film_main = '<div class="wrap">' + intro("Films", film_desc, links([("Film write-ups", "/writing/?topic=Film"), ("Fraud Files episodes", "#fraud-files")]))
    primary = [film for film in films if film.get("group") != "Fraud Files"]
    fraud = [film for film in films if film.get("group") == "Fraud Files"]
    film_main += '<div class="gallery">' + "".join(video_card(film) for film in primary) + '</div>'
    if fraud:
        film_main += section("The Fraud Files", '<div class="gallery compact">' + "".join(video_card(film, "h3") for film in fraud) + '</div>',anchor="fraud-files")
    page("Films", "/films/", film_desc, film_main + '</div>', active="/work/", image=movie["poster"])
    for film in films:
        if film.get("video") or film.get("episode"):
            film_page(film,by_slug[film["article"]])

    desc = "From earthquakes and thunder to tracking the stars. The one-pagers explain what each study asked, what it found, and what remains open."
    research_links = [("Google Scholar", "https://scholar.google.com/citations?user=PA1mcxIAAAAJ"), ("ORCID", "https://orcid.org/0000-0002-4079-0807")]
    research = '<div class="wrap">' + intro("Research", desc, links(research_links))
    papers = sorted(load("papers.json"), key=lambda paper: paper["year"], reverse=True)
    assert len({item["slug"] for item in papers}) == len(papers)
    assert all(re.fullmatch(r"[a-z0-9-]+", paper["slug"]) for paper in papers)
    formal = {"Journal article", "Conference paper", "Workshop paper"}
    groups = [
        ("Papers and proceedings", "papers", [p for p in papers if p["type"] in formal]),
        ("Research reports and theses", "reports", [p for p in papers if p["type"] in {"Technical report", "Doctoral thesis", "Master’s thesis", "Master's thesis"}]),
        ("Published abstracts", "abstracts", [p for p in papers if p["type"] == "Conference abstract"])
    ]
    assert sum(len(group) for _, _, group in groups) == len(papers)
    research += '<nav class="research-nav" aria-label="On this page">' + links([(title, "#" + anchor) for title, anchor, group in groups if group] + [("Talks", "#talks")]) + "</nav>"
    for title, anchor, group in groups:
        if group:
            research += section(title, paper_rows(group), anchor=anchor)
    for paper in papers:
        paper_page(paper)
    research += section("Talks", role_rows(profile["otherTalks"], roles=False), anchor="talks")
    research += section("Recognition", role_rows(profile["recognitions"], roles=False)) + "</div>"
    page("Research", "/research/", desc, research)

    about = f"""<div class="wrap">{intro("About", "Machine learning engineer and geophysicist by training.")}
    <div class="bio"><div class="bio-copy">
    <p>I worked in seismic interpretation in Norway. I went on to study how thunder moves the ground for a PhD in Vienna, then built probabilistic tools for reading earthquake signals at Stanford.</p>
    <p>I moved from research into applied machine learning at Nooks and Stripe, and co-founded Sweat AI to help business onboarding teams review evidence. I also build open-source tools, including Starling for coordinating coding agents and OpenPetCam for keeping an eye on my dog.</p>
    <p>I write about AI and engineering here and in Russian on <a href="{TELEGRAM}">AI для Всех</a>.</p>
    <div id="contact">{links([("See the CV", "/cv/"), ("GitHub", GITHUB), ("LinkedIn", LINKEDIN), ("Telegram DM", "https://t.me/crimeacs")])}</div>
    </div>{img("/assets/artemii.webp", "Portrait of Artemii Novoselov", 'class="portrait" width="640" height="800"')}</div>
    <div id="experience" class="bio-experience">{section("Experience", role_rows(profile["experience"]))}</div></div>"""
    page("About", "/about/", PROFILE, about, image="/assets/artemii.webp")

    cv_links = '<div class="no-print">' + links([("Download PDF", "/assets/artemii-novoselov-cv.pdf"), ("Research and publications", "/research/")]) + '</div>'
    cv_links += '<div class="cv-print-links"><a href="' + URL + '">' + URL + '</a> · <a href="' + LINKEDIN + '">LinkedIn</a> · <a href="' + GITHUB + '">GitHub</a></div>'
    cv = '<div class="wrap cv">' + intro(NAME, "Machine learning engineer · Founder · PhD in Geophysics", cv_links)
    cv += section("Experience", role_rows(profile["experience"]))
    cv += section("Education", role_rows(profile["education"]))
    cv += '</div>'
    page("CV", "/cv/", "Experience and education for Artemii Novoselov.", cv, active="/about/")

    page("Page not found", "/404.html", "The requested page could not be found.", '<div class="wrap">' + intro("Page not found", "Try the writing archive or return to the home page.", links([("Home", "/"), ("Writing", "/writing/")])) + '</div>')
    aliases()
    feeds(articles)

if __name__ == "__main__":
    main()
