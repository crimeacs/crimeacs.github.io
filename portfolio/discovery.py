"""Metadata and navigation for the portfolio's canonical content."""
import json
from html import escape
from pathlib import Path
from urllib.parse import urljoin

from scholar import scholar

ROOT = Path(__file__).resolve().parent
URL = "https://crimeacs.github.io"
NAME = "Artemii Novoselov"
PERSON = URL + "/#artemii"
SITE = URL + "/#website"
HOME = URL + "/"
GITHUB = "https://github.com/crimeacs"
PORTRAIT = URL + "/assets/artemii-novoselov.jpg"
LINKEDIN = "https://www.linkedin.com/in/artemii-novoselov/"
ORCID = "https://orcid.org/0000-0002-4079-0807"
SCHOLAR = "https://scholar.google.com/citations?user=PA1mcxIAAAAJ"
PROFILE = ("Artemii Novoselov works on foundation models, AI agents, swarm riding and signal processing. "
           "He co-founded Sweat AI and built Starling.")
# These two archived originals retain canonical links to their publishers.
SYNDICATED = {"/writing/conversion-audit/", "/writing/a-room-in-four-dimensions/"}
GOOGLE_VERIFICATION = "zeKjsmueVUgHhmmYJeEq-68siMOreGhtWISwRItiR1g"
SECTION_TITLES = {
    "/": "Artemii Novoselov · Foundation models, AI agents and signal processing",
    "/writing/": "Writing on AI agents, model training and experiments",
    "/research/": "Research papers on machine learning and seismology",
    "/work/": "Projects · Starling, OpenPetCam and open-source AI tools",
    "/films/": "AI short films, product demos and Fraud Files",
    "/cv/": "Artemii Novoselov · Machine learning CV",
    "/about/": "About Artemii Novoselov · Machine learning and geophysics",
    "/writing/beat2bit/": "Beat2Bit · Playing a MacBook with its motion sensors",
    "/writing/ai-agent-swarms-3-tier-rule/": "How to Use AI Teams Without Wasting Money (163 Live Tests)",
    "/writing/starling-benchmarks/": "Starling benchmark · Solo coding agents vs. swarms",
    "/writing/starling-flock-sizing/": "How many coding agents does a job need? Starling’s worker count",
    "/writing/stripe-compliance-agents/": "How Stripe uses AI agents in compliance reviews",
    "/writing/auto-improve/": "Auto-improve · Testing edits with an AI judge",
    "/writing/fine-tuning-for-risk-assessment/": "Fine-tuning a 4B language model for risk assessment at Stripe",
    "/writing/localizing-a-tap/": "Locating a tap with three accelerometers and simulated waves",
    "/writing/phasehunter/": "PhaseHunter · Seismic phase picking with uncertainty",
    "/writing/product-demo-director/": "Product Demo Director · Editing screen recordings with AI",
    "/writing/a-robot-that-picks-up-toys/": "Can a robot vacuum put the dog’s toys away?",
    "/writing/openpetcam-finds-the-dog/": "OpenPetCam · A self-hosted camera that finds my dog",
    "/writing/source-linked-knowledge-graphs/": "Knowledge graphs for tracing an AI agent’s sources",
    "/writing/funnel-tech-week/": "Funnel · Building a pitch around a website audit",
    "/writing/the-validator-flagged-its-own-announcement/": "AI Tells Validator flagged its own announcement",
    "/writing/tech-week-event-search/": "Поиск событий Tech Week с помощью эмбеддингов",
    "/writing/meta-graph-cli/": "Meta Graph CLI · Как я научил Claude постить в Instagram",
    "/films/charles-ponzi/": "Charles Ponzi and the postal coupon scheme · Fraud Files",
}
SECTIONS = {"/writing/":"Writing", "/research/":"Research", "/work/":"Projects", "/films/":"Films"}
CREDIT = {
    "starling-benchmarks": "Starling team",
    "swarm-riding-for-dummies": "Starling team",
    "swarm-riding-for-dummies-deep-dive": "Starling team",
    "starling-flock-sizing": "Starling team",
}

def ref(identifier):
    return {"@id":identifier}

def titles(route, title):
    base = SECTION_TITLES.get(route, title)
    if route.startswith("/films/") and route != "/films/" and route not in SECTION_TITLES:
        base += " · Fraud Files" if route.rstrip("/").split("/")[-1] in EPISODES else " · Short film"
    return base if NAME in base else base + " · " + NAME

def read(name):
    return json.loads((ROOT/name).read_text())

ARCHIVE = read("writing.json")
ARTICLES = {f"/writing/{e['slug']}/":e for e in ARCHIVE["articles"]}
PAPERS = {f"/research/{e['slug']}/":e for e in read("papers.json")}
FILMS = {f"/films/{e['slug']}/":e for e in ARCHIVE["films"] if e.get("video") or e.get("episode")}
EPISODES = {f["slug"] for f in FILMS.values() if f.get("episode")}
GUIDES = {f"/guides/{e['slug']}/":e for e in read("guides.json")}
VIDEOS = read("videos.json")
LANG = {k:v["language"] for k,v in ARTICLES.items() if v.get("language")}

TAP_PAGES = {"/play/tap/":"en", "/ru/play/tap/":"ru"}
LANG.update(TAP_PAGES)

def indexable(url):
    return url not in SYNDICATED and url != "/404.html"

def sections(route):
    if route in GUIDES:
        return "/writing/"
    if route == "/cv/":
        return "/about/"
    return next((p for p in SECTIONS if route.startswith(p) and p != route), None)

def person(full=False):
    node = {"@type":"Person", "@id":PERSON, "name":NAME, "url":URL+"/about/"}
    if full:
        node.update({
            "image":PORTRAIT, "description":PROFILE, "alternateName":"crimeacs",
            "sameAs":[GITHUB, LINKEDIN, ORCID, SCHOLAR],
            "knowsAbout":["Foundation models", "Machine learning", "AI agents", "Signal processing", "Seismology"],
        })
    return node

def byline(route):
    if route in FILMS and FILMS[route].get("episode"):
        return {"@type":"Organization","name":"Sweat AI","url":"https://getsweat.ai/"}
    if route in ARTICLES:
        slug = ARTICLES[route]["slug"]
        if slug in CREDIT:
            return {"@type":"Organization","name":CREDIT[slug],"url":GITHUB+"/starling"}
        if slug == "from-geophysics-to-ai":
            return None
    return person()

def breadcrumb(route, title):
    parent = sections(route)
    parts = [("/",NAME)]
    if parent:
        parts.append((parent, SECTIONS.get(parent,"About")))
    parts.append((route, title))
    return {"@type":"BreadcrumbList", "@id":URL+route+"#breadcrumbs",
            "itemListElement":[{"@type":"ListItem","position":i,"name":n,"item":URL+p}
                               for i,(p,n) in enumerate(parts,1)]}

def listing(route):
    if route == "/writing/":
        items = [(k,a["title"]) for k,a in sorted(ARTICLES.items(),key=lambda x:x[1].get('date',''), reverse=True)]
    elif route == "/research/":
        items = [(k,a["plainTitle"]) for k,a in PAPERS.items()]
    elif route == "/films/":
        items = [(k,a["title"]) for k,a in FILMS.items()]
    else:
        items = [(p["links"][0][1],p["name"]) for p in read("projects.json")]
    return {"@type":"ItemList","itemListOrder":"https://schema.org/ItemListUnordered",
            "itemListElement":[{"@type":"ListItem","position":n,"name":name,"url":urljoin(HOME,path)}
                               for n,(path,name) in enumerate(items,1)]}

def metadata(route, title, desc, image, content_type):
    full = titles(route, title)
    absolute = URL+route
    language = LANG.get(route,"en")
    if not indexable(route):
        return full, '<meta name="robots" content="noindex,follow">', language
    photo = urljoin(HOME, image)
    card = "summary" if "/assets/research/" in photo or photo==PORTRAIT else "summary_large_image"
    site = {"@type":"WebSite","@id":SITE,"url":HOME,"name":NAME,"publisher":ref(PERSON),"inLanguage":["en","ru"]}
    profile = person(route in {"/","/about/","/cv/"})
    page = {"@type":"WebPage","@id":absolute+"#page","url":absolute,"name":title or NAME,
            "description":desc,"inLanguage":language,"isPartOf":ref(SITE),"image":photo}
    graph = [site,profile,page]
    if route != "/":
        crumbs = breadcrumb(route,title)
        page["breadcrumb"] = ref(crumbs["@id"])
        graph.append(crumbs)
    published = None
    author = None
    if route in {"/","/about/"}:
        page.update({"@type":"ProfilePage","mainEntity":ref(PERSON)})
    elif route == "/cv/":
        page["about"] = ref(PERSON)
    elif route in TAP_PAGES:
        page["mainEntity"] = {"@type":"Game", "name":title, "url":absolute, "image":photo,
                              "description":desc, "inLanguage":language, "author":ref(PERSON),
                              "numberOfPlayers":1, "genre":"Puzzle"}
    elif route in SECTIONS:
        page.update({"@type":"CollectionPage", "mainEntity":listing(route)})
    elif route in FILMS and FILMS[route].get("video"):
        film = FILMS[route]
        measured = VIDEOS.get(film["slug"], {})
        if measured.get("uploadDate"):
            video = {"@type":"VideoObject","@id":absolute+"#video","name":title,
                     "description":desc,"thumbnailUrl":photo,"contentUrl":urljoin(HOME,film["video"]),
                     "mainEntityOfPage":ref(page["@id"]), **measured}
            page["mainEntity"] = ref(video["@id"])
            graph.append(video)
        page["relatedLink"] = URL+"/writing/"+film["article"]+"/"
    elif route == "/writing/from-geophysics-to-ai/":
        # This is a page about an interview. Artemii is the guest.
        page["about"] = ref(PERSON)
        page["mainEntity"] = {"@type":"CreativeWork", "genre":"Interview", "name":title,
                              "inLanguage":"ru", "contributor":ref(PERSON),
                              "url":ARTICLES[route]["links"][0][1],
                              "publisher":{"@type":"Organization","name":"Pattern of Success in IT"}}
    elif route in ARTICLES or route in PAPERS or route in GUIDES or route in FILMS:
        author = byline(route)
        article = {"@type":"BlogPosting" if route in ARTICLES else "Article",
                   "@id":absolute+"#article","url":absolute,"headline":title,"description":desc,
                   "inLanguage":language,"image":photo,"mainEntityOfPage":ref(page["@id"]),
                   "publisher":ref(PERSON)}
        page["mainEntity"] = ref(article["@id"])
        graph.append(article)
        if author:
            article["author"] = author
        else:
            article["about"] = ref(PERSON)
        if route in PAPERS:
            original, _ = scholar(PAPERS[route], absolute, PERSON)
            graph.append(original)
            article.update({"about":ref(original["@id"]), "citation":ref(original["@id"]),
                            "articleSection":"Research explainers"})
        elif route in ARTICLES:
            item = ARTICLES[route]
            article["articleSection"] = item["topic"]
            published = item.get("date")
            if item.get("updated"):
                article["dateModified"] = item["updated"]
            citations = [u for _,u in item.get("sources",[]) if u.startswith("https://")]
            if citations:
                article["citation"] = citations
        elif route in FILMS:
            article.update({"isPartOf":{"@type":"CreativeWorkSeries","name":"Fraud Files","url":URL+"/films/#fraud-files"},
                            "articleSection":"Fraud Files"})
            published = "2026-09-30"
        else:
            article["articleSection"] = "Guides"
            guide = GUIDES[route]
            primary = [u for _, u in guide["sources"] if u.startswith("https://")]
            related = [urljoin(HOME, e["href"]) for e in guide["entries"] if e["href"].startswith("/")]
            article["citation"] = list(dict.fromkeys(primary + related))
            published = GUIDES[route]["date"]
        if published:
            article["datePublished"] = published
        content_type="article"
    serialized = json.dumps({"@context":"https://schema.org","@graph":graph},separators=(',',':'),ensure_ascii=False).replace("<","\\u003c")
    fields = {
        "og:site_name":NAME,"og:type":content_type,"og:locale":"ru_RU" if language=="ru" else "en_US",
        "og:title":full,"og:description":desc,"og:url":absolute,"og:image":photo,
    }
    if published:
        fields["article:published_time"]=published
    tags = [
        f'<link rel="canonical" href="{absolute}">',
        '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">',
        f'<meta name="twitter:card" content="{card}">',
    ]
    if author:
        tags.append(f'<meta name="author" content="{escape(author["name"])}">')
    if route == "/":
        tags.append(f'<meta name="google-site-verification" content="{GOOGLE_VERIFICATION}">')
    tags.extend(f'<meta property="{k}" content="{escape(v)}">' for k,v in fields.items())
    tags.append(f'<script type="application/ld+json">{serialized}</script>')
    return full, "\n".join(tags), language
