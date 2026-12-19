"""Build the public portfolio into a new output directory with Python 3."""
from datetime import date
from hashlib import sha256
from html import escape
from pathlib import Path
from shutil import copy2, copytree
from sys import argv
import json
import discovery
from reading import follow_article
import re
import xml.etree.ElementTree as ET

SOURCE = Path(__file__).resolve().parent
OUT = Path(argv[1]).resolve()
URL = "https://crimeacs.github.io"
NAME = "Artemii Novoselov"
PROFILE = "Artemii Novoselov works on foundation models, AI agents, swarm riding and signal processing. Co-founder of Sweat AI and creator of Starling."
GITHUB = "https://github.com/crimeacs"
LINKEDIN = "https://www.linkedin.com/in/artemii-novoselov/"
TELEGRAM = "https://t.me/nn_for_science"
NAV = [("Writing", "/writing/"), ("Projects", "/work/"), ("Films", "/films/"), ("Research", "/research/"), ("About", "/about/")]
FOOT = [("GitHub", GITHUB), ("LinkedIn", LINKEDIN), ("Telegram", TELEGRAM), ("RSS", "/feed.xml")]
ROUTES = []
PORTRAIT = "/assets/artemii-novoselov.jpg"

def versioned(asset):
    digest = sha256((SOURCE / asset.lstrip("/")).read_bytes()).hexdigest()[:10]
    return f"{asset}?v={digest}"

def load(name):
    return json.loads((SOURCE / name).read_text())

def thumb(src):
    """The small WebP copy from thumbs.py when there is one, else the picture itself."""
    small = "/assets/thumbs/" + re.sub(r"[^a-z0-9]+", "-", src.lower().rsplit(".", 1)[0]).strip("-") + ".webp"
    return versioned(small) if (SOURCE / small.lstrip("/")).exists() else src

def short_date(day):
    return date.fromisoformat(day).strftime("%b %d, %Y").replace(" 0", " ")

def analytics():
    """Add PostHog to every published page, including editions and redirects."""
    config = load("analytics.json")
    tag = (f'<script src="{versioned("/assets/analytics.js")}" data-token="{escape(config["token"])}" '
           f'data-host="{escape(config["host"])}" data-defaults="{escape(config["defaults"])}" defer></script>\n</head>')
    for document in OUT.rglob("*.html"):
        html = document.read_text()
        assert "</head>" in html and "analytics.js" not in html, document
        document.write_text(html.replace("</head>", tag, 1))

def link(label, href, css=""):
    class_attr = f' class="{css}"' if css else ""
    return f'<a{class_attr} href="{escape(href)}">{escape(label)}</a>'

def links(items):
    return '<div class="link-row">' + "".join(link(label, url) for label, url in items) + '</div>'

def img(src, alt="", attrs=""):
    return f'<img src="{escape(src)}" alt="{escape(alt)}" {attrs}>'

def page(title, route, desc, main, *, active="", image=PORTRAIT, script="", kind="website"):
    full_title, search_tags, lang = discovery.metadata(route, title, desc, image, kind)
    active = active or route
    nav = "".join(
        f'<a href="{href}"' + (' aria-current="page"' if href == active else '') + f'>{label}</a>'
        for label, href in NAV
    )
    name = "" if route == "/" else f'<span>{NAME}</span>'
    brand = f'<a href="/" aria-label="{NAME}, home" class="wordmark"><img src="{versioned("/assets/icon.svg")}" width="44" height="28" alt="">{name}</a>'
    extra = ""
    if route in ("/about/", "/cv/"):
        extra = f'<link rel="stylesheet" href="{versioned("/assets/experience.css")}">'
    if route == "/research/":
        extra = f'<link rel="stylesheet" href="{versioned("/assets/research.css")}">'
    if route == "/work/":
        extra = f'<link rel="stylesheet" href="{versioned("/assets/projects.css")}">'
    if "data-reading-tools" in main:
        extra += reading_assets()
    if route in discovery.TAP_PAGES:
        extra += f'<link rel="stylesheet" href="{versioned("/assets/tap.css")}">'
        for path, code in discovery.TAP_PAGES.items():
            extra += f'\n<link rel="alternate" hreflang="{code}" href="{URL}{path}">'
        extra += f'\n<link rel="alternate" hreflang="x-default" href="{URL}/play/tap/">'
    for marker, part in [('class="lab-slot"', 'lab'), ('class="b2"', 'beat'), ('id="route-replay"', 'routes')]:
        if marker in main:
            css, js = [versioned(f"/assets/lab/{part}.{ext}") for ext in ("css", "js")]
            extra += f'<link rel="stylesheet" href="{css}">\n<script src="{js}" defer></script>'
    if 'id="flock"' in main:
        extra += f'<script src="{versioned("/assets/lab/flight.js")}" defer></script>'
    if "data-queue" in main or "data-validator" in main:
        extra += f'<link rel="stylesheet" href="{versioned("/assets/lab/extras.css")}">'
    document = f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(full_title)}</title>
<meta name="description" content="{escape(desc)}">
{search_tags}
<link rel="icon" href="{versioned("/assets/icon.svg")}" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/editions/sweat/assets/type/hanken-var-latin.woff2" crossorigin>
<link rel="stylesheet" href="{versioned("/assets/site.css")}">
{extra}
<link rel="alternate" type="application/atom+xml" title="{NAME} · Writing" href="/feed.xml">
</head>
<body class="{'front' if route == '/' else 'inside'}">
<a class="skip-link" href="#main">Skip to content</a>
<header class="wrap site-header">
{brand}
<nav aria-label="Main">{nav}</nav>
</header>
<main id="main">
{main}
</main>
<footer class="site-footer wrap">
{link(NAME, "/", "wordmark")}
{links(FOOT)}
</footer>
{f'<script src="{versioned(script)}" defer></script>' if script else ''}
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
                   + img(thumb(artwork), "", 'loading="lazy" decoding="async"') + '</a>') if artwork else ""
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

def project_row(slug, title, text, target, actions):
    cover = versioned(f"/assets/projects/{slug}.webp")
    # One link and keyboard stop for the illustration and title.
    return f"""<article class="gallery-card project-item" id="{escape(slug)}">
<h3><a class="grid-title" href="{escape(target)}"><img src="{cover}" width="384" height="384" alt="" loading="lazy" decoding="async">{escape(title)}</a></h3>
<p>{escape(text)}</p>
{links(actions)}
</article>"""

def role_rows(items):
    rows = []
    for item in items:
        trail = [("Source", item["url"])] if item.get("url") else []
        trail.extend((label, item[key]) for key, label in [("code", "Code"), ("video", "Watch talk")] if item.get(key))
        title = escape(item["organization"])
        detail = item["title"]
        evidence = " · ".join(link(label, href) for label, href in item.get("references", []))
        rows.append(f"""<li>
<img class="role-thumb" src="{versioned(item["thumbnail"])}" width="136" height="136" alt="" loading="lazy" decoding="async">
<span class="meta">{escape(str(item["period"]))}</span>
<div class="role-copy"><h3>{title}</h3><strong>{escape(detail)}</strong><p>{escape(item["summary"])}{(" " + evidence) if evidence else ""}</p>
{links(trail) if trail else ''}</div></li>""")
    return '<ul class="ledger roles">' + "\n".join(rows) + "</ul>"

def reading_assets():
    return f'<link rel="stylesheet" href="{versioned("/assets/reading.css")}">\n<script src="{versioned("/assets/reading.js")}" defer></script>'

def article(entry, related):
    if entry.get("edition"):
        route = article_url(entry)
        copytree(SOURCE / "editions" / entry["slug"], OUT / route.lstrip("/"))
        # Keep the original edition intact and add the site controls outside it.
        document = OUT / route.lstrip("/") / "index.html"
        edition = document.read_text()
        tools = follow_article(entry["title"], URL + route, named=True)
        edition = edition.replace("</head>", reading_assets() + "</head>", 1)
        document.write_text(edition.replace("</body>", tools + "</body>", 1))
        ROUTES.append(route)
        return
    body = (SOURCE / "stories" / (entry["slug"] + ".html")).read_text()
    if "<!-- experiment:" in body:
        body = re.sub(r'<!-- experiment:(swarm|tabletop|ridgecrest) -->', lambda m: signals(m.group(1)), body)
    if "<!-- route-block -->" in body:
        body = body.replace("<!-- route-block -->", json.dumps(load("assets/lab/route-block.json"), separators=(",", ":")).replace("<", "\\u003c"))
    actions = entry["links"]
    if entry["slug"] == "localizing-a-tap":
        actions = [("Play Hidden tap", "/play/tap/"), ("Играть по-русски", "/ru/play/tap/"), *actions]
    source_links = entry.get("sources", [])
    guide = next(((pr,g) for pr,g in discovery.GUIDES.items()
                  if any(row["href"].split("#")[0] == article_url(entry) for row in g["entries"])), None)
    notes = '<div class="entry-end"><h2>Sources and further reading</h2><ul>' + "".join(
        f'<li>{link(label, href)}</li>' for label, href in source_links
    ) + '</ul></div>' if source_links else ""
    more = '<div class="entry-end"><h2>Keep reading</h2><ul>' + "".join(
        f'<li>{link(item["title"], article_url(item))}</li>' for item in related
    ) + '</ul></div>' if related else ""
    if guide:
        more += '<p class="caption">Reading guide · ' + link(guide[1]["title"],guide[0]) + '</p>'
    time = f'<time datetime="{entry["date"]}">{short_date(entry["date"])}</time>' if entry.get("date") else ""
    if entry.get("updated"):
        time += f'<span>Updated <time datetime="{entry["updated"]}">{short_date(entry["updated"])}</time></span>'
    byline = escape(entry.get("credit", NAME))
    author = discovery.byline(article_url(entry))
    if author and author["name"] == NAME:
        byline = byline.replace(NAME,link(NAME,"/about/"),1) if NAME in byline else link(NAME,"/about/") + " · " + byline
    elif author and author["name"] == "Starling team":
        byline = byline.replace("Starling team",link("Starling team", GITHUB+"/starling"),1)
    main = f"""<article class="wrap entry story">
<header class="entry-head">
{link("All writing", "/writing/", "entry-back")}
<p class="topic">{escape(entry["topic"])}</p><h1>{escape(entry["title"])}</h1>
<p class="standfirst">{escape(entry["summary"])}</p>
<div class="meta"><span>{byline}</span>{time}<span>{max(1,round(entry['words']/220))} min read</span></div>
{links(actions)}
</header>
<div class="article-body">{body}{follow_article(entry["title"], article_url(entry), named=not author or author["name"] != NAME)}{notes}{more}</div>
</article>"""
    page(entry["title"], article_url(entry), entry["summary"], main, active="/writing/", kind="article", image=("/assets/beat2bit-preview.png" if entry["slug"]=="beat2bit" else entry.get("social",PORTRAIT)), script="/assets/stories.js" if "data-queue" in main or "data-validator" in main else "")

def paper_url(paper):
    return f'/research/{paper["slug"]}/'

def research_cover(slug):
    return versioned(f"/assets/research/{slug}.webp")

def research_row(title, target, year, cover, details):
    # The title is the keyboard link. The illustrated link adds a larger pointer target.
    return f"""<li>
<a class="research-thumb" href="{escape(target)}" aria-label="{escape(title)}" tabindex="-1">
<img src="{research_cover(cover)}" width="512" height="512" alt="" loading="lazy" decoding="async">
</a>
<span class="meta">{escape(str(year))}</span>
<h3>{link(title, target, "grid-title")}</h3>
<div class="research-details">{details}</div>
</li>"""

def paper_rows(papers):
    rows = []
    for paper in papers:
        original_label, original = paper["sources"][0]
        details = f"""<p class="reference-title">{escape(paper["title"])}</p>
<p>{escape(paper["summary"])}</p>
<p class="topic">{escape(paper["venue"])} · {escape(paper["type"])}</p>
{links([("Read the one-pager", paper_url(paper)), (original_label, original)])}"""
        rows.append(research_row(paper["plainTitle"], paper_url(paper), paper["year"], paper["slug"], details))
    return '<ul class="ledger papers illustrated">' + "\n".join(rows) + "</ul>"

def presentation_rows(items):
    rows = []
    for item in items:
        trail = [(label, item[key]) for key, label in [("code", "Code"), ("video", "Watch talk")] if item.get(key)]
        details = f"""<strong>{escape(item["venue"])}</strong><p>{escape(item["summary"])}</p>
{links(trail) if trail else ''}"""
        rows.append(research_row(item["title"], item["url"], item["year"], item["cover"], details))
    return '<ul class="ledger illustrated">' + "\n".join(rows) + "</ul>"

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
    page(paper["plainTitle"], paper_url(paper), paper["summary"], main, active="/research/", script="/assets/print.js", image=research_cover(paper["slug"]))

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
        active="/films/", image=film["poster"], kind="article")
        return
    track = ""
    if film.get("captionsLocal"):
        track = f'<track kind="captions" srclang="en" label="English" src="{escape(film["captionsLocal"])}">'
    page(film["title"], f'/films/{film["slug"]}/', film["summary"], f"""
    <div class="wrap entry"><div class="entry-head">{link("All films", "/films/", "entry-back")}
    <h1>{escape(film["title"])}</h1><p class="standfirst">{escape(film["summary"])}</p>
    <div class="meta"><time datetime="{discovery.VIDEOS[film['slug']]['uploadDate']}">{discovery.VIDEOS[film['slug']]['uploadDate']}</time></div>
    {links(actions)}</div>
    <figure class="entry-lead">
    <video controls playsinline preload="none" {'poster="' + escape(film["poster"]) + '"' if film.get("poster") else ""} aria-label="{escape(film["title"])}">
    <source src="{escape(film["video"])}" type="video/mp4">{track}
    {link("Open the video file", film["video"])}
    </video>
    </figure><div class="article-body">{links(([("Original publication", film["url"])] if not film["url"].startswith("/writing/") else []) + [("Open video file", film["video"])])}
    </div></div>""", active="/films/", image=film.get("poster") or PORTRAIT)

def aliases():
    for old, (new, label) in {
        "/resume/": ("/cv/", "CV"), "/projects/": ("/work/", "Work"),
        "/contact/": ("/about/#contact", "Contact"), "/stats/": ("/about/", "About"),
        "/msu.ai/": ("/about/#experience", "Teaching and experience"), "/blog/": ("/writing/", "Writing"),
        "/200.html": ("/", NAME),
    }.items():
        write(old, f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{label} · {NAME}</title><link rel="canonical" href="{URL}{new.split('#')[0]}"><meta http-equiv="refresh" content="0; url={new}"><link rel="stylesheet" href="{versioned("/assets/site.css")}"></head><body><main class="wrap page-intro"><h1>{label}</h1><p>{link("Continue to " + label, new)}</p></main></body></html>''')

def feeds(articles):
    atom = "http://www.w3.org/2005/Atom"
    ET.register_namespace("", atom)
    feed = ET.Element(f"{{{atom}}}feed")
    tag = lambda elem, name, value: setattr(ET.SubElement(elem, f"{{{atom}}}{name}"), "text", value)
    tag(feed, "title", f"{NAME} · Writing")
    tag(feed, "id", URL + "/writing/")
    dated = [entry for entry in articles if entry.get("date")]
    tag(feed, "updated", max(e.get("updated", e["date"]) for e in dated) + "T12:00:00Z")
    ET.SubElement(feed, f"{{{atom}}}link", {"href": URL + "/feed.xml", "rel": "self"})
    ET.SubElement(feed, f"{{{atom}}}link", {"href": URL + "/writing/"})
    tag(ET.SubElement(feed, f"{{{atom}}}author"), "name", NAME)
    for entry in dated:
        node = ET.SubElement(feed, f"{{{atom}}}entry")
        article_href = URL + article_url(entry)
        tag(node, "id", article_href)
        tag(node, "title", entry["title"])
        tag(node, "updated", entry.get("updated", entry["date"]) + "T12:00:00Z")
        tag(node, "summary", entry["summary"])
        author = discovery.byline(article_url(entry))
        if entry["slug"] in {"making-our-claymation-ad","a-room-in-four-dimensions","from-geophysics-to-ai"}:
            credit = {"making-our-claymation-ad":"Sweat AI","a-room-in-four-dimensions":"OpenPetCam contributors","from-geophysics-to-ai":"Pattern of Success in IT"}[entry["slug"]]
        else:
            credit = author["name"]
        tag(ET.SubElement(node, f"{{{atom}}}author"), "name", credit)
        ET.SubElement(node, f"{{{atom}}}link", {"href": article_href})
    ET.ElementTree(feed).write(OUT / "feed.xml", encoding="utf-8", xml_declaration=True)
    discovery_files()

def guide_links():
    return section("Reading guides", links([(g["label"], route) for route,g in discovery.GUIDES.items()]), anchor="guides")

def guide_pages():
    for route,guide in discovery.GUIDES.items():
        title = guide["title"]
        headings,*rows = guide["table"]
        cols = "".join(f'<th scope="col">{escape(n)}</th>' for n in headings)
        facts = "".join("<tr>"+"".join(f"<td>{escape(v)}</td>" for v in row)+"</tr>" for row in rows)
        follow = "".join(f'<li>{link(g["label"], p)}</li>' for p,g in discovery.GUIDES.items() if p != route)
        table_source = " " + link(*guide["tableSource"]) if guide.get("tableSource") else ""
        paragraphs = "".join(f"""<section id="step-{i}">
<h2>{escape(e["title"])}</h2>
<p>{escape(e["text"])} {link(text,e["href"])}</p>
</section>""" for i,(e,text) in enumerate(zip(guide["entries"],guide["links"],strict=True),1))
        main = f"""<article class="wrap entry story">
<header class="entry-head">{link("All guides","/writing/#guides","entry-back")}
<h1>{escape(title)}</h1><p class="standfirst">{escape(guide["summary"])}</p>
<div class="meta">{link(NAME,"/about/")} <time datetime="{guide["date"]}">{guide["date"]}</time></div></header>
<div class="article-body">
<div class="table-scroll" tabindex="0" role="region" aria-label="{escape(guide["label"])}">
<table aria-describedby="guide-note"><thead><tr>{cols}</tr></thead><tbody>{facts}</tbody></table></div>
<p id="guide-note" class="caption">{escape(guide["tableNote"])}{table_source}</p>
<p>{escape(guide["lesson"])}</p>
{paragraphs}
<section class="entry-end"><h2>Sources and examples</h2>{links(guide["sources"])}</section>
<section class="entry-end"><h2>More guides</h2><ul>{follow}</ul></section></div>
</article>"""
        page(title,route,guide["description"],main,active="/writing/",kind="article",image=guide["image"])

def discovery_files():
    """Only link original canonical pages. No fake modification dates or tracking IDs."""
    routes = [r for r in ROUTES if discovery.indexable(r)]
    assert len(routes)==len(set(routes))
    write("/sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          ''.join(f'  <url><loc>{escape(URL+r)}</loc></url>\n' for r in routes) + "</urlset>\n")
    write("/robots.txt", f"User-agent: *\nAllow: /\nSitemap: {URL}/sitemap.xml\n")
    # This is a public ownership file, required by the IndexNow protocol.
    key=(SOURCE/"indexnow.txt").read_text().strip()
    assert re.fullmatch(r"[a-f0-9]{32}",key)
    write(f"/{key}.txt",key)

    def listing(items):
        return "\n".join(f"- [{label}]({URL + path})" for label,path in items)

    guide_list = listing((g["title"],p) for p,g in discovery.GUIDES.items())
    papers = listing((p["plainTitle"],route) for route,p in discovery.PAPERS.items())
    articles = listing((entry["title"],route) for route,entry in discovery.ARTICLES.items() if route in routes)
    write("/llms.txt", f"""# {NAME}

> {PROFILE}

## Background

- [Profile and experience]({URL}/about/)
- [CV]({URL}/cv/)
- [Projects and source code]({URL}/work/)
- [GitHub]({GITHUB})
- [ORCID]({discovery.ORCID})

## Guides

{guide_list}

## Experiments and data

- [Starlings puzzle]({URL}/#flock), [Hidden tap]({URL}/play/tap/) ([по-русски]({URL}/ru/play/tap/)), [earthquake picks]({URL}/#ridgecrest) and [melody memory]({URL}/#echo)

- [Starling benchmark]({URL}/writing/starling-benchmarks/#race) and [model call counts and checkpoints]({URL}/assets/lab/starling.json)
- [Locating taps]({URL}/writing/localizing-a-tap/#tabletop) and [held-out examples]({URL}/assets/lab/rounds.json)
- [PhaseHunter]({URL}/writing/phasehunter/#ridgecrest), [Ridgecrest recording]({URL}/assets/ridgecrest-ci-wbs.json) and [model estimates]({URL}/assets/lab/phasehunter-estimates.json)
- [Playable Beat2Bit instrument]({URL}/writing/beat2bit/#play)

## Writing

{articles}

## Research

These articles explain published work. Each includes the bibliographic record, original authors and source links.

{papers}

## Archives

- [Films and transcripts]({URL}/films/)
- [Writing]({URL}/writing/)
- [Publications and talks]({URL}/research/)
- [Atom feed]({URL}/feed.xml)
- [Sitemap]({URL}/sitemap.xml)
""")


def game_shell():
    return """<section id="flock" class="experiment" aria-label="Guide the starlings home">
    <div class="fly-head"><strong>Guide the starlings home</strong><span class="fly-level"></span></div>
    <p class="fly-intro" id="fly-help">Tap a circle to switch paths. Match the birds to their numbered houses.</p>
    <div class="sky" role="group" aria-label="Flight paths" aria-describedby="fly-help flights">
    <svg aria-hidden="true" focusable="false"></svg>
    </div>
    <div class="fly-tools">
      <span role="status" aria-atomic="true"><span class="fly-result"></span><span class="fly-description" id="flights"></span></span>
      <button type="button" class="fly-undo">Undo</button><button type="button" class="fly-hint">Hint</button>
      <button type="button" class="fly-next action primary" hidden></button>
    </div>
    <div class="fly-after"><span>I borrowed these birds from my AI project, <a href="/writing/swarm-riding-for-dummies/">Starling</a>.</span>
      <a href="#swarm" data-swap>Watch the AI race <span aria-hidden="true">→</span></a></div>
    </section>"""


def echo_game():
    article = (SOURCE / "stories" / "beat2bit.html").read_text()
    instrument = re.search(r'<figure id="play".*?</figure>', article, re.S).group()
    return f"""<section id="echo" class="experiment" aria-label="Echo a melody">{instrument}
    <div class="fly-after"><a href="/writing/beat2bit/">How I turned my MacBook into a drum <span aria-hidden="true">→</span></a></div></section>"""

def signals(only=None):
    """Provide meaningful source links and inline data so no external service is needed."""
    specs = {
        "swarm": ("AI swarm", "How three coding agents made one program faster", "/writing/starling-benchmarks/", ["lab/starling"]),
        "tabletop": ("Tabletop tap", "Find the tap from three accelerometers", "/writing/localizing-a-tap/", ["lab/rounds", "tap-examples"]),
        "ridgecrest": ("Earthquake", "Read a real earthquake with PhaseHunter", "/writing/phasehunter/", ["ridgecrest-ci-wbs", "lab/phasehunter-estimates"]),
    }
    if only:
        specs = {only:specs[only]}
    fallback = {
        "swarm": "Starling’s three builders and judge made 79 model calls in 15 minutes. The swarm reached 1,131 cycles, seven more than a lead agent with two helpers.",
        "tabletop": "Compare recordings from three accelerometers. Eight held-out taps test a waveform matcher on locations it has never seen.",
        "ridgecrest": "On the Ridgecrest recording, PhaseHunter put the first arrival at 5.20 seconds and the second at 13.35 seconds. The analyst’s second pick was 12.76 seconds.",
    }
    tabs, displays, payload = [], [], {}
    for key,(name, label, href, assets) in specs.items():
        tabs.append(f'<a href="#{key}" aria-controls="{key}">{name}</a>')
        payload[key] = [load(f"assets/{path}.json") for path in assets]
        displays.append(f'<section id="{key}" aria-label="{name}" class="experiment"><p>{fallback[key]} <a href="{href}">{label}</a></p></section>')
    names = ''.join(tabs) if not only else f'<strong>{specs[only][0]}</strong>'
    if not only:
        names = '<span class="games-title">Games</span>' + "".join(f'<a href="#{key}" aria-controls="{key}">{label}</a>' for key, label in
                        [('flock','Starlings'),('tabletop','<span class="hide-small">Hidden&nbsp;</span>tap'),('ridgecrest','Quake'),('echo','Echo')])
        displays = ['<noscript><p>Turn on JavaScript to play the four games, or read about <a href="/writing/beat2bit/">the six-note laptop</a> and the experiments below.</p></noscript>', game_shell(), *displays, echo_game()]
    data = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace("<","\\u003c")
    return f"""<div class="lab-slot"><section class="lab" aria-label="Games and experiments">
    <div class="lab-top"><nav aria-label="Games and experiments">{names}</nav><button type="button" class="enlarge" hidden aria-label="Expand experiment"></button></div>
    {''.join(displays)}
    <script type="application/json" class="lab-data">{data}</script>
    </section></div>"""


def tap_pages():
    for route, lang in discovery.TAP_PAGES.items():
        ru = lang == "ru"
        title = "Сейсмология на кухне" if ru else "Hidden tap"
        description = ("Я прикрепил три датчика к столешнице и восемь раз по ней стукнул. Угадайте, куда пришёлся каждый удар. За ответ с точностью до 2 см получите очко." if ru else
                       "I put three sensors on my kitchen counter and tapped it eight times. Can you find each tap? Get within 2 cm to score a point.")
        switch = link("English", "/play/tap/") if ru else link("По-русски", "/ru/play/tap/")
        experiment = signals("tabletop").replace('id="tabletop"', f'id="tabletop" lang="{lang}" data-challenge')
        experiment = experiment.replace('<strong>Tabletop tap</strong>', f'<span class="tap-author">{link(NAME,"/about/")}</span>')
        if ru:
            experiment = experiment.replace('aria-label="Tabletop tap"', 'aria-label="Удары по столешнице"').replace('aria-label="Games and experiments"', 'aria-label="Игра"')
            experiment = re.sub(r'<p>Compare recordings.*?</p>', '<p>Для игры нужен JavaScript. <a href="https://t.me/nn_for_science/2714">Посмотреть эксперимент</a></p>', experiment)
        source = link("Видео эксперимента", "https://t.me/nn_for_science/2714") if ru else link("How the sensors work", "/writing/localizing-a-tap/")
        next_game = link("Сыграть мелодию", "/#echo") if ru else link("Play a melody", "/#echo")
        follow = link("Мой канал в Telegram", TELEGRAM) if ru else link("Follow my experiments", "/feed.xml")
        main = f"""<div class="wrap tap-page">
<header class="tap-opening">
{img(versioned('/assets/projects/finding-a-tap.webp'), '', 'width="104" height="104" fetchpriority="high"')}
<h1>{title}</h1><span class="language">{switch}</span>
<p>{description}</p></header>
{experiment}
<nav class="link-row tap-links" aria-label="{'Дальше' if ru else 'More experiments'}">{source}{next_game}{follow}</nav>
</div>"""
        page(title, route, description, main, image=versioned(f"/assets/lab/tap-{lang}.jpg"))

def homepage(articles):
    # The six newest articles, newest first. An entry here only replaces the card’s
    # headline, blurb, picture and label. A new article needs no entry to appear.
    cards = {row[0]: row for row in [
        ("two-losing-plans", "The four tests Codex was right to fail",
         "Should a filename start with é? Changing one line in the grader reversed the result of my coding experiment.",
         "/assets/lab/filename-thumb.svg", "An accented é highlighted in a filename", "Starling research"),
        ("twelve-ai-clay-films", "Twelve AI clay films in five days, for $184",
         "Why did people stop scrolling for a man printing his own money, but skip the man who sold the Eiffel Tower?",
         "/assets/editions/sweat/blog/media/claymation/styled-shot.webp", "Clay figures in the Sweat office", "Sweat AI"),
        ("swarm-riding-for-dummies", "Swarm Riding for Dummies",
         "The agent wrote the code. Then it wrote the tests. When should you bring in a second pair of eyes?",
         "/assets/journal/starling-launch.jpg", "A scripted replay of the Starling board", "Starling"),
        ("beat2bit", "Playing my MacBook like a drum",
         "A knock makes the laptop move and twist. Those two signals tell me which note to send to a music model.",
         "/assets/beat2bit.svg", "The six notes on my MacBook", "Beat2Bit"),
        ("a-room-in-four-dimensions", "A 4D map of my living room with a $12 camera",
         "My dog Sandy walks out of the frame. What can the camera remember about the room she’s in?",
         "/assets/editions/builds/openpetcam/media/blog/film/week-observations.jpg", "OpenPetCam’s reconstruction with a week of sightings", "OpenPetCam"),
        ("how-i-started-with-python", "How I started with Python",
         "I needed a break from studying for my exams. My choices were Python and Game of Thrones.",
         "/assets/editions/profile/python-cover.webp", "Cover of my original 2018 essay", "2018"),
        ("ai-agent-swarms-3-tier-rule", "How to use AI teams without wasting money",
         "Won’t ten AIs cost ten times as much? I ran 163 tests to find out when a team beats one smart model.",
         "/assets/journal/ai-agent-swarms-3-tier-rule/hero-smolswarm-vs-starling.jpg", "Four small birds sharing notes beside one large bird", "Starling research"),
        ("starling-flock-sizing", "How many agents does this job need?",
         "Eight reports to check, or one report with a mistake somewhere. The two requests look the same in a chat box.",
         "/assets/starling.webp", "The Starling board with five workers", "Starling"),
        ("starling-benchmarks", "Agentic swarms: when they help and when they hurt",
         "Put several coding agents on one goal and you get a team or a crowd. What decides which?",
         "/assets/starling-board.webp", "The Starling board", "Starling"),
    ]}
    dates = {entry["slug"]: entry for entry in articles}
    def card(entry):
        if entry["slug"] in cards:
            return cards[entry["slug"]]
        title = entry["title"].split(": ")[0] if len(entry["title"]) > 70 else entry["title"]
        return (entry["slug"], title, entry["summary"], entry.get("social") or PORTRAIT, "", entry["topic"])
    features = [card(entry) for entry in articles[:6]]
    clips = {"OpenPetCam": "/assets/room-title.mp4", "Starling": "/assets/journal/starling-launch.mp4",
             "Sweat AI": "/assets/editions/sweat/blog/media/claymation/styled-shot.mp4"}
    def preview(photo, alt, project):
        clip = clips.get(project)
        video = f'<video aria-hidden="true" muted playsinline preload="none" src="{clip}"></video>' if clip else ""
        still = img(thumb(photo), alt, 'loading="lazy" decoding="async"')
        return f'<div class="preview">{still}{video}</div>'

    readings = "".join(f"""
        <li><a class="pick" href="/writing/{slug}/"><div>
        <span class="pick-source">{escape(project)} · <span style="white-space:nowrap"><time datetime="{dates[slug]["date"]}">{short_date(dates[slug]["date"]).split(",")[0]}</time> · {max(1, round(dates[slug]["words"]/220))} min</span></span><h3>{escape(title)}</h3>
        <p>{escape(blurb)}</p></div>
        {preview(photo,alt,project)}</a></li>"""
        for slug,title,blurb,photo,alt,project in features)
    projects = [
        ("auto-improve", "One model rewrites a draft. Another judges both versions twice.", "auto-improve", "/writing/auto-improve/"),
        ("Claude Note", "A searchable memory for coding sessions, synced to Obsidian.", "claude-note", "/writing/memory-engineering/"),
        ("Starling", "A shared board for Claude Code, Codex and Antigravity.", "starling", "/writing/starling-benchmarks/"),
        ("OpenPetCam", "A camera that pans around the room looking for my dog.", "OpenPetCam", "/writing/openpetcam-finds-the-dog/"),
        ("Product Demo Director", "A video editor that cuts to the rhythm of the narration.", "product-demo-director", "/writing/product-demo-director/"),
        ("PhaseHunter", "A model for timing seismic waves and measuring uncertainty.", "PhaseHunter", "/writing/phasehunter/"),
    ]
    tools = "".join(f'<li><h3>{link(name,story)}</h3><span>{escape(blurb)}</span>{link("GitHub", GITHUB+"/"+repo)}</li>' for name,blurb,repo,story in projects)
    return f"""<div class="wrap front-page">
    <section class="identity" aria-labelledby="person">
    {img(thumb(PORTRAIT), "Artemii Novoselov", 'class="headshot" width="560" height="560" fetchpriority="high"')}
    <div class="identity-text">
    <h1 id="person">{NAME}</h1>
    <p>I work on <a href="/about/#models">foundation models</a>, from pre-training to post-training. At Stripe, I contributed to <a href="/writing/fine-tuning-for-risk-assessment/">risk assessment</a> and <a href="/writing/stripe-compliance-agents/">compliance reviews</a>. I co-founded <a href="https://getsweat.ai/">Sweat AI</a> and built <a href="/writing/swarm-riding-for-dummies/">Starling</a> to run teams of AI agents. I call it <span style="white-space:nowrap">swarm riding</span>.</p>
    <p class="second-line">I’m also a geophysicist. I used seismology to <a href="/writing/beat2bit/">play my MacBook like a drum</a>.</p>
    {links([("GitHub",GITHUB),("LinkedIn",LINKEDIN),("Telegram",TELEGRAM),("CV","/cv/")])}
    </div></section>
    {signals()}
    <section class="reading"><div class="section-heading"><h2>Latest writing</h2>{link("All writing","/writing/")}</div><ul>{readings}</ul></section>
    <section class="home-projects"><div class="section-heading"><h2>Open source</h2>{link("All projects","/work/")}</div>
    <ul>{tools}</ul></section>
    {guide_links()}
    </div>"""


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

    movie = films[0]
    page("", "/", PROFILE, homepage(articles), script="/assets/seismogram.js")
    guide_pages()
    tap_pages()

    tabs = ["All", "Engineering", "Product", "Film", "Research"]
    filters = "".join(f'<button type="button" data-topic="{topic}" aria-pressed="{str(topic == "All").lower()}">{topic}</button>' for topic in tabs)
    controls = f"""<div class="journal-controls" data-journal-controls hidden>
    <div class="filters" role="group" aria-label="Filter by topic">{filters}</div>
    <label class="search"><span class="sr-only">Search writing</span><input type="search" placeholder="Search writing"><span class="search-icon" aria-hidden="true"></span></label>
    </div><p class="sr-only" data-status role="status"></p>"""
    journal_desc = "Notes on training models, working with agents, making films and picking signals out of noise."
    journal = '<div class="wrap">' + intro("Writing", journal_desc, links([("GitHub", GITHUB), ("Telegram in Russian", TELEGRAM), ("RSS", "/feed.xml"), ("Reading guides", "#guides")])) + controls + index(articles)
    journal += '<p class="empty" data-empty hidden>No entries match your search.</p>'
    if archive.get("elsewhere"):
        external = '<ul>' + "".join(f'<li>{link(label, href)}</li>' for label, href in archive["elsewhere"]) + '</ul>'
        journal += section("More from the archive", external, css="archive-elsewhere")
    journal += guide_links() + "</div>"
    page("Writing", "/writing/", journal_desc, journal, script="/assets/journal.js")
    by_slug = {entry["slug"]:entry for entry in articles}
    groups = [
        ["swarm-riding-for-dummies", "swarm-riding-for-dummies-deep-dive", "starling-benchmarks", "starling-flock-sizing", "two-losing-plans"],
        ["openpetcam-finds-the-dog", "a-room-in-four-dimensions", "a-robot-that-picks-up-toys"],
        ["product-demo-director", "making-our-claymation-ad", "our-puppet-studio-on-modal"],
        ["source-linked-knowledge-graphs","memory-engineering","auto-improve","the-validator-flagged-its-own-announcement"],
        ["chappe","meta-graph-cli","predicting-hacker-news","auto-improve"],
        ["stripe-compliance-agents","fine-tuning-for-risk-assessment","from-geophysics-to-ai"],
        ["tech-week-event-search","funnel-tech-week","conversion-audit","from-mobbin-to-a-working-dashboard"],
        ["localizing-a-tap","beat2bit","phasehunter","how-i-started-with-python","from-geophysics-to-ai"],
    ]
    for entry in articles:
        neighbors = [key for group in groups if entry["slug"] in group for key in group if key in by_slug and key != entry["slug"]]
        related = [by_slug[key] for key in dict.fromkeys(neighbors)][:3]
        article(entry, related)

    work_desc = "Explore Starling, OpenPetCam, PhaseHunter and the tools I built for coding agents, motion sensors and video editing. Includes code and demos."
    featured_projects, other_projects = works[:4], works[4:]
    tiles = []
    for item in featured_projects:
        tile = row_gallery(item["name"], item["description"], item.get("cover"), item["links"][0][1], item["links"], alt=item.get("alt", ""))
        tiles.append(tile.replace('class="gallery-card"', f'class="gallery-card" id="{item["slug"]}"', 1))
    others = [project_row(item["slug"], item["name"], item["description"], item["links"][0][1], item["links"]) for item in other_projects]
    work = '<div class="wrap">' + intro("Projects", work_desc, links([("Film archive", "/films/"), ("GitHub", GITHUB)]))
    work += '<section class="gallery" aria-label="Featured projects">' + "".join(tiles) + '</section>'
    lab_notes = [
        ("risk-reviews", "Learning from risk reviews", "What did Stripe’s study find when a language model trained on past review decisions?", "/writing/fine-tuning-for-risk-assessment/", "Stripe study", "https://stripe.dev/blog/training-llms-for-risk-assessment"),
        ("beat2bit", "Beat2Bit", "I used my laptop’s accelerometer and gyroscope to steer a music model with my fingertips.", "/writing/beat2bit/", "Play six notes", "/writing/beat2bit/#play"),
        ("finding-a-tap", "Finding a tap", "I pre-trained a model on simulated vibrations and fine-tuned it with taps on a stone countertop.", "/writing/localizing-a-tap/", "Play Hidden tap", "/play/tap/"),
        ("dog-steps", "Counting a dog’s steps", "I developed a step counter in Python and used Codex to test the firmware that reads a collar’s accelerometer.", "https://t.me/nn_for_science/2614", "Original post · Русский", "https://t.me/nn_for_science/2614"),
    ]
    notes = "".join(project_row(slug, name, desc, url, [(label, more)]) for slug, name, desc, url, label, more in lab_notes)
    work += section("Models and sensors", '<div class="gallery compact">' + notes + '</div>', anchor="models-and-sensors")
    work += section("More open-source work", '<div class="gallery compact">' + "".join(others) + '</div>', anchor="open-source") + '</div>'
    page("Projects", "/work/", work_desc, work, image="/assets/starling-board.webp")

    film_desc = "Project films, Sweat AI’s claymation experiments, and the complete Fraud Files series."
    film_main = '<div class="wrap">' + intro("Films", film_desc, links([("Film write-ups", "/writing/?topic=Film"), ("Fraud Files episodes", "#fraud-files")]))
    primary = [film for film in films if film.get("group") != "Fraud Files"]
    fraud = [film for film in films if film.get("group") == "Fraud Files"]
    film_main += '<div class="gallery">' + "".join(video_card(film) for film in primary) + '</div>'
    if fraud:
        film_main += section("The Fraud Files", '<div class="gallery compact">' + "".join(video_card(film, "h3") for film in fraud) + '</div>',anchor="fraud-files")
    page("Films", "/films/", film_desc, film_main + '</div>', active="/films/", image=movie["poster"])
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
    research += section("Talks", presentation_rows(profile["otherTalks"]), anchor="talks")
    research += section("Recognition", presentation_rows(profile["recognitions"])) + "</div>"
    page("Research", "/research/", desc, research, image=research_cover("star-tracker-centroids"))

    about = f"""<div class="wrap">{intro(NAME, "")}
    <div class="bio"><div class="bio-copy">
    <p id="models">I work on foundation models and agents. At Stripe, I contributed to work on <a href="https://www.linkedin.com/posts/artemii-novoselov_fine-tuning-llms-for-risk-assessment-activity-7515819740825591808-NBb8">risk assessment</a> and <a href="https://www.linkedin.com/posts/artemii-novoselov_production-grade-ai-agents-for-financial-activity-7478460381368147968-9Ug9">compliance reviews</a>.</p>
    <p>One result from <a href="https://stripe.dev/blog/training-llms-for-risk-assessment#does-sft-learn-new-knowledge">Stripe’s risk study</a> caught my eye. After training on fraud labels, the model made it easier to pick out signs that a business was legitimate. I wrote <a href="/guides/foundation-models/">a guide to the experiments</a>.</p>
    <p>On the agent side, <a href="https://aws.amazon.com/blogs/machine-learning/production-grade-ai-agents-for-financial-compliance-lessons-from-stripe/#task-decomposition-and-review-orchestration">Stripe and AWS describe</a> how a reviewer’s answer shapes the next question. Here are <a href="/writing/stripe-compliance-agents/">my notes on that handoff</a>.</p>
    <p>At <a href="https://getsweat.ai/">Sweat AI</a>, which I co-founded, we built software to check business records and show reviewers where each claim came from.</p>
    <h2 id="agents">Swarm riding</h2>
    <p>Give three coding agents the same problem and let them talk from the start. What happens if the first one to speak has a bad idea?</p>
    <p>That’s the sort of question I built <a href="https://github.com/crimeacs/starling">Starling</a> to explore. I call it <a href="/writing/swarm-riding-for-dummies/">swarm riding</a>. Let agents try things their own way. When one figures something out, help the others build on it.</p>
    <p>Sometimes a simpler setup wins. In <a href="/writing/starling-benchmarks/#race">one 15-minute race</a>, one agent with two helpers beat our swarm by seven processor cycles and spent fewer tokens doing it.</p>
    <h2 id="signals">Signal processing and IMUs</h2>
    <p>I’m also a geophysicist. I learned <a href="/writing/how-i-started-with-python/">Python in Trondheim</a>, interpreted seismic data in Norway, and went to Vienna for a PhD on how <a href="/research/thunderseis-doctoral-thesis/">thunder shakes the ground</a>. In Vienna, I studied how pre-trained seismic models transfer between regions and instruments. At Stanford I built <a href="/writing/phasehunter/">PhaseHunter</a> to estimate when a wave arrived and how uncertain that estimate was.</p>
    <p>At <a href="https://www.nooks.ai/blog-posts/low-latency-human-detection-at-scale">Nooks</a>, I adapted a seismic detector to answer a very different question. Did a person just say “hello,” or did we reach voicemail?</p>
    <p>I keep finding uses for signal processing in everyday objects. At Fi, I trained models on video and motion data from dog collars. I’ve written about <a href="https://t.me/nn_for_science/2614">counting a dog’s steps</a> from a collar accelerometer.</p>
    <p>I’ve also tried running that problem backwards. Start with a video of a dog. Track the collar in three dimensions, smooth its path, and take two derivatives. Now you have an estimate of the acceleration from video alone. Getting the scale right is a separate calibration problem.</p>
    <p>I also built <a href="/writing/beat2bit/">Beat2Bit</a>, a musical instrument that reads the inertial measurement unit (IMU) inside my MacBook. Its accelerometer picks up the knock and its gyroscope helps me figure out which side I tapped.</p>
    <p>For another experiment I put three accelerometers on a stone countertop. I could simulate as many taps as I liked. Real ones required standing there and tapping the counter. I <a href="/writing/localizing-a-tap/#pretraining">pre-trained a model on simulated waves</a> and fine-tuned it on recordings from my fingers.</p>
    <p>My dog Sandy inspired a <a href="/writing/openpetcam-finds-the-dog/">camera that looks for her</a> and a much harder problem, <a href="/writing/a-robot-that-picks-up-toys/">putting away her toys</a>. I write here and in Russian on <a href="{TELEGRAM}">AI для Всех</a>.</p>
    <div id="contact">{links([("See the CV", "/cv/"), ("GitHub", GITHUB), ("LinkedIn", LINKEDIN), ("Telegram DM", "https://t.me/crimeacs")])}</div>
    </div>{img(thumb(PORTRAIT), "Artemii Novoselov", 'class="portrait" width="560" height="560"')}</div>
    <div id="experience" class="bio-experience">{section("Experience", role_rows(profile["experience"]))}</div></div>"""
    page("About", "/about/", "What I learned from Stripe’s published research, how I built Starling for coding agents, and what earthquake research taught me about motion sensors.", about, image=PORTRAIT)

    cv_links = '<div class="no-print">' + links([("Download PDF", versioned("/assets/artemii-novoselov-cv.pdf")), ("Research and publications", "/research/")]) + '</div>'
    cv_links += '<div class="cv-print-links"><a href="' + URL + '">' + URL + '</a> · <a href="' + LINKEDIN + '">LinkedIn</a> · <a href="' + GITHUB + '">GitHub</a></div>'
    cv = '<div class="wrap cv">' + intro(NAME, "Foundation model pre-training and post-training · AI agents and swarm riding · Signal processing", cv_links)
    cv += section("Experience", role_rows(profile["experience"]), anchor="experience")
    cv += section("Education", role_rows(profile["education"]), anchor="education")
    cv += '</div>'
    page("CV", "/cv/", "Artemii Novoselov’s experience in foundation models, machine learning and scientific research, with a downloadable CV and links to publications.", cv, active="/about/")

    page("Page not found", "/404.html", "The requested page could not be found.", '<div class="wrap">' + intro("Page not found", "Try the writing archive or return to the home page.", links([("Home", "/"), ("Writing", "/writing/")])) + '</div>')
    aliases()
    feeds(articles)
    analytics()

if __name__ == "__main__":
    main()
