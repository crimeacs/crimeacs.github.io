"""Build the public portfolio into a new output directory with Python 3."""
from datetime import date
from hashlib import sha256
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

def link(label, href, css=""):
    class_attr = f' class="{css}"' if css else ""
    return f'<a{class_attr} href="{escape(href)}">{escape(label)}</a>'

def links(items):
    return '<div class="link-row">' + "".join(link(label, url) for label, url in items) + '</div>'

def img(src, alt="", attrs=""):
    return f'<img src="{escape(src)}" alt="{escape(alt)}" {attrs}>'

def page(title, route, desc, main, *, active="", image=PORTRAIT, script="", kind="website", schema=None):
    full_title = f"{title} · {NAME}" if title else NAME
    active = active or route
    nav = "".join(
        f'<a href="{href}"' + (' aria-current="page"' if href == active else '') + f'>{label}</a>'
        for label, href in NAV
    )
    social_image = URL + image if image.startswith("/") else image
    serialized = json.dumps(schema).replace("<", "\\u003c")
    structured = f'<script type="application/ld+json">{serialized}</script>' if schema else ""
    name = "" if route == "/" else f'<span>{NAME}</span>'
    brand = f'<a href="/" aria-label="{NAME}, home" class="wordmark"><img src="{versioned("/assets/icon.svg")}" width="44" height="28" alt="">{name}</a>'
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
<link rel="icon" href="{versioned("/assets/icon.svg")}" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/editions/sweat/assets/type/hanken-var-latin.woff2" crossorigin>
<link rel="stylesheet" href="{versioned("/assets/site.css")}">
<link rel="alternate" type="application/atom+xml" title="{NAME} · Writing" href="/feed.xml">
{structured}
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
    page(entry["title"], article_url(entry), entry["summary"], main, active="/writing/", kind="article", image=entry.get("social",PORTRAIT), schema=data, script="/assets/stories.js")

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
        active="/films/", image=film["poster"], kind="article")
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
    </div></div>""", active="/films/", image=film.get("poster") or PORTRAIT)

def aliases():
    for old, (new, label) in {
        "/resume/": ("/cv/", "CV"), "/projects/": ("/work/", "Work"),
        "/contact/": ("/about/#contact", "Contact"), "/stats/": ("/about/", "About"),
        "/msu.ai/": ("/about/#experience", "Teaching and experience"), "/blog/": ("/writing/", "Writing"),
        "/200.html": ("/", NAME),
    }.items():
        write(old, f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{label} · {NAME}</title><link rel="canonical" href="{URL}{new}"><meta http-equiv="refresh" content="0; url={new}"><link rel="stylesheet" href="{versioned("/assets/site.css")}"></head><body><main class="wrap page-intro"><h1>{label}</h1><p>{link("Continue to " + label, new)}</p></main></body></html>''')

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

def seismogram():
    """Draw the original PhaseHunter tutorial window at its native sample rate."""
    record = load("assets/ridgecrest-ci-wbs.json")
    signal = record["channels"]["BHZ"]
    peak = max(abs(value) for value in signal)
    span = (len(signal) - 1) / record["sampleRateHz"]
    trace = ' '.join(f'{i},{(-value/peak*64):.2f}' for i,value in enumerate(signal))
    markers = "".join(
        f'<span class="arrival" style="left:{a["seconds"]/span*100:.5f}%"><b>{a["phase"]} wave</b>'
        f'<span>{a["seconds"]:.2f} s</span></span>' for a in record['arrivals'])
    notebook = record["provenance"]["notebook"]
    return f"""<figure class="signal" id="ridgecrest">
    <div class="wave">
    <svg viewBox="0 -68 {len(signal)-1} 136" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="{trace}" fill="none" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-linejoin="round" stroke-width="1.36"/>
    </svg>
    {markers}
    <div class="probe" aria-hidden="true" hidden><output></output></div>
    <input hidden type="range" aria-label="Inspect time in the earthquake recording" aria-describedby="read-wave" step="0.025" min="0" max="{span}" value="0">
    </div>
    <figcaption><span>Ridgecrest, CA <span>·</span> M6.4 <span>·</span> July 4, 2019</span></figcaption>
    <span id="read-wave" class="sr-only">At station CI.WBS the P wave arrived 5.20 seconds into the recording and the S wave arrived at 12.76 seconds. Use the arrow keys to move one sample at a time.</span>
    <details class="wave-info"><summary>How to read this</summary>
    <div><p>Start at the tallest peak and work your way back to the left. Can you see the little wiggle just after five seconds?</p>
    <p>That’s the P wave. It arrived 5.20 seconds into the recording, squeezing and stretching the rock as it passed. The slower S wave arrived 7.56 seconds later and shook the rock at right angles to its direction of travel.</p>
    <p>These marks come from a human analyst’s picks at the same station. <a href="/writing/phasehunter/">PhaseHunter</a> estimates those times and how uncertain they are.</p>
    <p>You’re looking at 30 seconds of vertical motion recorded at CI.WBS in California. The trace uses the original BHZ samples, scaled to fit. The catalog marks come from the HHZ and HHN channels.</p>
    <p>Data from the <a href="https://doi.org/10.7914/SN/CI">Southern California Seismic Network (Caltech/USGS)</a> via the <a href="https://doi.org/10.7909/C3WD3xH1">Southern California Earthquake Data Center</a>.</p>
    {links([("Original notebook",notebook),("Recording and picks","/assets/ridgecrest-ci-wbs.json"),("USGS event",record["provenance"]["event"])])}
    </div></details></figure>"""

def swarm_timeline():
    """Render per-call timing and usage without exposing any session content."""
    run = load("assets/starling-session.json")
    batches = run["calls"]
    calls = sorted((t, key, tokens) for key, rows in batches.items() for t, tokens in rows)
    assert len(calls) == 79 and sum(n for _, _, n in calls) == 144455
    lines = []
    for key, title in zip(("z1", "z2", "z3", "zjudge"), ("Builder 1", "Builder 2", "Builder 3", "Judge")):
        marks = ""
        for i, (time, owner, size) in enumerate(calls):
            if owner != key:
                continue
            diameter = max(4, (size / 13800)**.5 * 23)
            marks += f'<i data-call="{i}" data-time="{time}" data-size="{size}" style="left:{time/9:.3f}%;--d:{diameter:.1f}px"></i>'
        lines.append(f'<div class="track"><span>{title}</span><div class="rail">{marks}</div></div>')
    ticks = "".join(f'<span style="left:{m/15*100}%">{m} min</span>' for m in (0, 5, 10, 15))
    return f"""<figure class="signal swarm" id="swarm">
    <div class="run">
      {''.join(lines)}
      <div class="tick-line" aria-hidden="true">{ticks}</div>
      <input hidden type="range" min="0" max="{len(calls)-1}" step="1" value="0" aria-label="Inspect model calls in time order" aria-describedby="run-legend">
    </div>
    <figcaption><span id="run-legend">Starling · 79 calls in 15 minutes</span><output hidden aria-hidden="true"></output></figcaption>
    <details class="wave-info"><summary>How to read this</summary>
    <div><p>Each blue dot marks a model call. Bigger dots mean more output tokens. The fourth row stays quiet for eleven minutes. That’s the judge, the one agent we asked to keep its hands off the code.</p>
    <p>We gave three agents the same program to speed up. They had four minutes to try different approaches before sharing what worked. The first builder combined their changes, and the judge checked the result. Move along the chart or use the arrow keys to inspect a call.</p>
    <p>In this run, the best solo attempt needed 1,304 processor cycles. The swarm got it down to 1,131. One agent with two subagents did slightly better at 1,124 and used fewer tokens. That’s why I’m interested in <a href="/writing/swarm-riding-for-dummies/">when to bring agents together</a>.</p>
    <p>Times are rounded to the nearest second from the last log entry for each call. Dot area scales with output tokens, with a minimum size for readability.</p>
    {links([("Benchmark notes", "/writing/starling-benchmarks/"), ("Results on GitHub", run["source"]), ("Chart data", "/assets/starling-session.json")])}
    </div></details></figure>"""


def table_signals():
    records = load("assets/tap-examples.json")["signals"]
    examples = []
    for location in ("C", "A", "B"):
        readings = records[location]
        peak = max(abs(n) for series in readings.values() for n in series)
        strongest = max(readings, key=lambda k:max(map(abs,readings[k])))
        def waveform(label, series):
            points = ' '.join(f'{i},{(-n/peak*22):.2f}' for i, n in enumerate(series))
            return f"""<div class="sensor"><span>{label}</span>
            <svg viewBox="0 -24 {len(series)-1} 48" preserveAspectRatio="none" aria-hidden="true">
            <polyline points="{points}" fill="none" vector-effect="non-scaling-stroke" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>
            </svg><span>{max(map(abs,series)):.2f}</span></div>"""
        rows = ''.join(waveform(label, readings[label]) for label in "ABC")
        examples.append(f'<div data-location="{location}" {"" if location=="C" else "hidden"} aria-label="Tap beside {location}, largest peak at {strongest}">{rows}</div>')
    buttons = ''.join(f'<button type="button" data-pick="{k}" aria-pressed="{str(k=="C").lower()}" aria-label="Show the signals from a tap beside sensor {k}">{k}</button>' for k in "ABC")
    return f"""<figure class="signal tap" id="tabletop">
    <div class="apparatus">
    <div class="sensor-map" role="group" aria-label="Choose where I tapped">
    <svg viewBox="0 0 248 177" aria-hidden="true"><path d="M0 177 L124 0 L248 177 Z" vector-effect="non-scaling-stroke" stroke-width="1" stroke-dasharray="3 3" stroke="currentColor" fill="none"/></svg>
    {buttons}</div>
    <div class="readings">{''.join(examples)}</div>
    </div>
    <figcaption><span aria-live="polite">Tap near C · Biggest peak at A</span></figcaption>
    <details class="wave-info"><summary>How to read this</summary>
    <div><p>I tapped a stone countertop beside C. Look at A, almost 25 cm away. It felt a bigger jolt than the sensor right by my finger. Try A or B on the triangle to see what changed when I moved my hand.</p>
    <p>Each line shows the vibration recorded by one accelerometer over about 300 milliseconds. The number at the right is its largest absolute change in acceleration magnitude from the mean, in m/s². All three lines share a scale within each tap.</p>
    <p>Seismologists use small differences in arrival time to locate an earthquake. I tried the same trick here, then pre-trained a neural network on simulated vibrations and fine-tuned it on real ones.</p>
    {links([("The experiment", "/writing/localizing-a-tap/"), ("Original demo", "https://t.me/nn_for_science/2714"), ("Chart data", "/assets/tap-examples.json")])}
    </div></details></figure>"""


def signals():
    names = [("swarm", "AI swarm"), ("tabletop", "Tabletop tap"), ("ridgecrest", "Earthquake")]
    tabs = "".join(f'<a href="#{key}" aria-controls="{key}">{name}</a>' for key,name in names)
    return f"""<section class="signals" aria-label="Interactive experiments">
    <div class="switcher" aria-label="Choose an experiment">{tabs}</div>
    {swarm_timeline()}{table_signals()}{seismogram()}
    </section>"""



def homepage():
    features = [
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
    ]
    clips = {"OpenPetCam": "/assets/room-title.mp4", "Starling": "/assets/journal/starling-launch.mp4",
             "Sweat AI": "/assets/editions/sweat/blog/media/claymation/styled-shot.mp4"}
    def preview(photo, alt, project):
        clip = clips.get(project)
        video = f'<video aria-hidden="true" muted playsinline preload="none" src="{clip}"></video>' if clip else ""
        still = img(photo, alt, 'loading="lazy" decoding="async"')
        return f'<div class="preview">{still}{video}</div>'

    readings = "".join(f"""
        <li><a class="pick" href="/writing/{slug}/"><div>
        <span class="pick-source">{escape(project)}</span><h3>{escape(title)}</h3>
        <p>{escape(blurb)}</p></div>
        {preview(photo,alt,project)}</a></li>"""
        for slug,title,blurb,photo,alt,project in features)
    projects = [
        ("Starling", "A shared board for Claude Code, Codex and Antigravity.", "starling", "/writing/starling-benchmarks/"),
        ("OpenPetCam", "A camera that pans around the room looking for my dog.", "OpenPetCam", "/writing/openpetcam-finds-the-dog/"),
        ("Product Demo Director", "A video editor that cuts to the rhythm of the narration.", "product-demo-director", "/writing/product-demo-director/"),
        ("PhaseHunter", "A model for timing seismic waves and measuring uncertainty.", "PhaseHunter", "/writing/phasehunter/"),
    ]
    tools = "".join(f'<li><h3>{link(name,story)}</h3><span>{escape(blurb)}</span>{link("GitHub", GITHUB+"/"+repo)}</li>' for name,blurb,repo,story in projects)
    return f"""<div class="wrap front-page">
    <section class="identity" aria-labelledby="person">
    {img(PORTRAIT, "Artemii Novoselov", 'class="headshot" width="1254" height="1254" fetchpriority="high"')}
    <div class="identity-text">
    <h1 id="person">{NAME}</h1>
    <p>I work on <a href="/about/#models">foundation models</a>, from pre-training to post-training. At <a href="/writing/fine-tuning-for-risk-assessment/">Stripe</a>, I fine-tuned language models to assess risk. I co-founded <a href="https://getsweat.ai/">Sweat AI</a> and built <a href="/writing/swarm-riding-for-dummies/">Starling</a> to run teams of AI agents. I call it <span style="white-space:nowrap">swarm riding</span>.</p>
    <p class="second-line">I’m also a geophysicist. I used seismology to <a href="/writing/beat2bit/">play my MacBook like a drum</a>.</p>
    {links([("GitHub",GITHUB),("LinkedIn",LINKEDIN),("Telegram",TELEGRAM),("CV","/cv/")])}
    </div></section>
    {signals()}
    <section class="reading"><div class="section-heading"><h2>Selected writing</h2>{link("All writing","/writing/")}</div><ul>{readings}</ul></section>
    <section class="home-projects"><div class="section-heading"><h2>Open source</h2>{link("All projects","/work/")}</div>
    <ul>{tools}</ul></section>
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
    person = {"@context": "https://schema.org", "@type": "Person", "name": NAME, "url": URL,
              "description": PROFILE, "image": URL + PORTRAIT,
              "sameAs": [GITHUB, LINKEDIN, TELEGRAM, "https://orcid.org/0000-0002-4079-0807"]}
    page("", "/", PROFILE, homepage(), schema=person, script="/assets/seismogram.js")

    tabs = ["All", "Engineering", "Product", "Film", "Research"]
    filters = "".join(f'<button type="button" data-topic="{topic}" aria-pressed="{str(topic == "All").lower()}">{topic}</button>' for topic in tabs)
    controls = f"""<div class="journal-controls" data-journal-controls hidden>
    <div class="filters" role="group" aria-label="Filter by topic">{filters}</div>
    <label class="search"><span class="sr-only">Search writing</span><input type="search" placeholder="Search writing"><span class="search-icon" aria-hidden="true"></span></label>
    </div><p class="sr-only" data-status role="status"></p>"""
    journal_desc = "Notes on training models, working with agents, making films and picking signals out of noise."
    journal = '<div class="wrap">' + intro("Writing", journal_desc, links([("GitHub", GITHUB), ("Telegram in Russian", TELEGRAM), ("RSS", "/feed.xml")])) + controls + index(articles)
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
        ["localizing-a-tap","beat2bit","phasehunter","how-i-started-with-python","from-geophysics-to-ai"],
    ]
    for entry in articles:
        neighbors = [key for group in groups if entry["slug"] in group for key in group if key in by_slug and key != entry["slug"]]
        related = [by_slug[key] for key in dict.fromkeys(neighbors)][:3]
        article(entry, related)

    work_desc = "A few things I’ve built, from tools for AI agents to a musical instrument you play by tapping a laptop."
    featured_projects, other_projects = works[:4], works[4:]
    tiles = []
    for item in featured_projects:
        tile = row_gallery(item["name"], item["description"], item.get("cover"), item["links"][0][1], item["links"], alt=item.get("alt", ""))
        tiles.append(tile.replace('class="gallery-card"', f'class="gallery-card" id="{item["slug"]}"', 1))
    others = [row_gallery(item["name"], item["description"], None, item["links"][0][1], item["links"], heading="h3") for item in other_projects]
    work = '<div class="wrap">' + intro("Projects", work_desc, links([("Film archive", "/films/"), ("GitHub", GITHUB)]))
    work += '<section class="gallery" aria-label="Featured projects">' + "".join(tiles) + '</section>'
    lab_notes = [
        ("Training a model for risk", "What did a language model learn from past decisions by human reviewers at Stripe?", "/writing/fine-tuning-for-risk-assessment/", "Stripe study", "https://stripe.dev/blog/training-llms-for-risk-assessment"),
        ("Beat2Bit", "I used my laptop’s accelerometer and gyroscope to steer a music model with my fingertips.", "/writing/beat2bit/", "Play six notes", "/writing/beat2bit/#play"),
        ("Finding a tap", "I pre-trained a model on simulated vibrations and fine-tuned it with taps on a stone countertop.", "/writing/localizing-a-tap/", "Try the recordings", "/#tabletop"),
        ("Counting a dog’s steps", "I developed a step counter in Python and used Codex to test the firmware that reads a collar’s accelerometer.", "https://t.me/nn_for_science/2614", "Original post · Русский", "https://t.me/nn_for_science/2614"),
    ]
    notes = "".join(row_gallery(name, desc, None, url, [(label, more)], heading="h3") for name, desc, url, label, more in lab_notes)
    work += section("Models and sensors", '<div class="gallery compact">' + notes + '</div>', anchor="models-and-sensors")
    work += section("More open-source work", '<div class="gallery compact">' + "".join(others) + '</div>') + '</div>'
    page("Work", "/work/", work_desc, work)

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
    research += section("Talks", role_rows(profile["otherTalks"], roles=False), anchor="talks")
    research += section("Recognition", role_rows(profile["recognitions"], roles=False)) + "</div>"
    page("Research", "/research/", desc, research)

    about = f"""<div class="wrap">{intro(NAME, "")}
    <div class="bio"><div class="bio-copy">
    <p id="models">At <a href="/writing/fine-tuning-for-risk-assessment/">Stripe</a>, I led a team working on foundation models for risk. We fine-tuned an open-weight language model on past review decisions. Then we looked inside it. A simple classifier could now pick up more evidence that a business was legitimate, including whether its description was consistent.</p>
    <p>My part of the post-training work included co-designing a tokenizer, fine-tuning models at different scales and building tools to compare them on the same cases. I also worked on <a href="/writing/stripe-compliance-agents/">AI agents for compliance reviews</a>.</p>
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
    </div>{img(PORTRAIT, "Artemii Novoselov", 'class="portrait" width="1254" height="1254"')}</div>
    <div id="experience" class="bio-experience">{section("Experience", role_rows(profile["experience"]))}</div></div>"""
    page("About", "/about/", PROFILE, about, image=PORTRAIT)

    cv_links = '<div class="no-print">' + links([("Download PDF", "/assets/artemii-novoselov-cv.pdf"), ("Research and publications", "/research/")]) + '</div>'
    cv_links += '<div class="cv-print-links"><a href="' + URL + '">' + URL + '</a> · <a href="' + LINKEDIN + '">LinkedIn</a> · <a href="' + GITHUB + '">GitHub</a></div>'
    cv = '<div class="wrap cv">' + intro(NAME, "Foundation model pre-training and post-training · AI agents and swarm riding · Signal processing", cv_links)
    cv += section("Experience", role_rows(profile["experience"]))
    cv += section("Education", role_rows(profile["education"]))
    cv += '</div>'
    page("CV", "/cv/", "Experience and education for Artemii Novoselov.", cv, active="/about/")

    page("Page not found", "/404.html", "The requested page could not be found.", '<div class="wrap">' + intro("Page not found", "Try the writing archive or return to the home page.", links([("Home", "/"), ("Writing", "/writing/")])) + '</div>')
    aliases()
    feeds(articles)

if __name__ == "__main__":
    main()
