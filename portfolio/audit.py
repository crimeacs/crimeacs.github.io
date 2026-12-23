"""Offline audit. Usage: python3 audit.py /path/to/built-site (requires beautifulsoup4)."""
from collections import Counter, defaultdict, deque
from datetime import datetime
import json
from pathlib import Path
import re
import sys
from urllib.parse import urljoin, urlsplit, unquote
from urllib.robotparser import RobotFileParser
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup

BASE = 'https://crimeacs.github.io'
ROOT = Path(sys.argv[1]).resolve()
EDITIONS = {'/writing/' + slug + '/' for slug in (
    'a-room-in-four-dimensions', 'conversion-audit', 'from-mobbin-to-a-working-dashboard',
    'making-our-claymation-ad', 'mars-sunset-crack', 'memory-engineering', 'our-puppet-studio-on-modal',
    'twelve-ai-clay-films')}
ORIGINALS = {
    '/writing/a-room-in-four-dimensions/': 'https://openpetcam.com/blog/room-in-4d.html',
    '/writing/conversion-audit/': 'https://www.funnel.fyi/blog/free-website-conversion-audit-skill'}
LEGACY = {'/200.html':'/', '/contact/':'/about/#contact', '/msu.ai/':'/about/#experience',
          '/resume/':'/cv/', '/blog/':'/writing/', '/stats/':'/about/', '/projects/':'/work/'}
ERR = '/404.html'
issues = []
warnings = []
links = defaultdict(set)
external = set()
titles = defaultdict(set)
descriptions = defaultdict(set)
indexable, excluded, mirrored, redirected, schemas = set(), set(), set(), set(), set()
tags = Counter()


def problem(route, message):
    issues.append(f'{route} {message}')


def routeof(f):
    return '/' + f.relative_to(ROOT).as_posix().removesuffix('index.html')


def clean(s):
    return ' '.join(s.split())


files = {routeof(f):f for f in ROOT.rglob('*.html')}
if not files or '/' not in files:
    raise SystemExit('Build directory must contain index.html')
documents = {r:BeautifulSoup(f.read_text(), 'html.parser') for r, f in files.items()}
anchors = {r: {x['id'] for x in d.find_all(id=True)} | {x['name'] for x in d.find_all('a',attrs={'name': True})}
           for r,d in documents.items()}


def check_url(route, ref, kind):
    if not ref or ref.startswith(('javascript:', 'data:', 'blob:', 'mailto:', 'tel:')):
        return
    uri = urlsplit(urljoin(BASE + route, ref))
    if uri.netloc != urlsplit(BASE).netloc:
        external.add(uri._replace(fragment='').geturl())
        return
    dest = ROOT / unquote(uri.path).lstrip('/')
    if dest.is_dir():
        dest /= 'index.html'
    if not dest.is_file():
        problem(route, f'broken {kind}: {ref}')
        return
    if dest.suffix == '.html':
        target = routeof(dest)
        if kind == 'a':
            links[route].add(target)
        if kind == 'a' and uri.fragment and unquote(uri.fragment) not in anchors.get(target, set()):
            problem(route, f'unknown fragment {ref}')


def schema_objects(obj):
    if isinstance(obj, list):
        for x in obj:
            yield from schema_objects(x)
    elif isinstance(obj, dict):
        yield obj
        for x in obj.values():
            yield from schema_objects(x)


def check_schema(route, value):
    try:
        data = json.loads(value, parse_constant=lambda x: (_ for _ in ()).throw(ValueError(x)))
    except ValueError as exc:
        problem(route, f'bad JSON-LD: {exc}')
        return
    roots = data if isinstance(data, list) else [data]
    if not roots or not all(isinstance(x, dict) and x.get('@context') and ('@type' in x or '@graph' in x) for x in roots):
        problem(route, 'missing JSON-LD type, graph or context')
        return
    schemas.add(route)
    for item in schema_objects(data):
        ty = item.get('@type', [])
        ty = [ty] if isinstance(ty, str) else ty
        if not isinstance(ty, list) or any(not isinstance(t, str) for t in ty):
            problem(route, 'invalid @type')
            continue
        tags.update(ty)
        for key in ('url','image','contentUrl','thumbnailUrl','embedUrl','mainEntityOfPage'):
            val = item.get(key)
            for url in (val if isinstance(val,list) else [val]):
                if isinstance(url, str):
                    check_url(route, url, 'JSON-LD ' + key)
        for key in ('datePublished','dateModified','uploadDate'):
            if item.get(key) and not re.fullmatch(r'\d{4}(?:-\d\d(?:-\d\d(?:T.*)?)?)?', str(item[key])):
                problem(route, f'invalid {key}')
        if set(ty) & {'Article', 'BlogPosting', 'TechArticle'}:
            missing = [k for k in ['headline','image','author'] if not item.get(k)]
            if missing:
                warnings.append(f'{route} sparse article schema, missing {missing}')


for route, doc in documents.items():
    for e in doc.find_all(True):
        for attr in ('href', 'src', 'poster', 'data-src', 'srcset'):
            if not e.get(attr) or (attr == 'data-src' and e.name not in ('img','iframe','video','audio','source')):
                continue
            if attr == 'srcset' and not e[attr].startswith('data:'):
                for i in e[attr].split(','):
                    if i.strip():
                        check_url(route, i.strip().split()[0], 'srcset')
            else:
                check_url(route, e[attr], e.name)
    for script in doc.select('script[type="application/ld+json"]'):
        check_schema(route, str(script.string))
    canon = [e.get('href','') for e in doc.select('link[rel="canonical"]')]
    robots = ','.join(m.get('content','').lower() for m in doc.select('meta[name="robots"]'))
    noindex = bool(re.search(r'\b(noindex|none)\b', robots))
    refresh = doc.find('meta', attrs={'http-equiv':re.compile('^refresh$',re.I)})
    if refresh:
        redirected.add(route)
        target = re.match(r'0\s*;\s*url=(.+)$',refresh.get('content',''),re.I)
        if not target:
            problem(route,'expected immediate redirect')
            continue
        href=urljoin(BASE + route, target[1].strip().strip('"\''))
        check_url(route, href, 'redirect')
        if route in LEGACY and href!=BASE+LEGACY[route]:
            problem(route,'unexpected legacy redirect target')
        if canon != [href.split('#')[0]]:
            problem(route, 'redirect canonical must match target without fragment')
        if not doc.select('a[href]'):
            problem(route,'missing fallback link')
        continue
    if noindex or route==ERR:
        excluded.add(route)
        if route==ERR and not noindex:
            warnings.append('404 lacks explicit noindex')
        continue
    if route in ORIGINALS and canon==[ORIGINALS[route]]:
        mirrored.add(route)
    else:
        indexable.add(route)
        if canon!=[BASE+route]:
            problem(route, f'canonical {canon} does not match page')
    if len(doc.select('head > title'))!=1 or not doc.title.get_text(strip=True):
        problem(route,'missing/duplicate title')
    else:
        titles[clean(doc.title.get_text())].add(route)
    if len(doc.select('h1'))!=1:
        problem(route,'expected one h1')
    meta={e.get('property',e.get('name','')):e.get('content','') for e in doc.select('meta')}
    for key in ('description','og:title','og:description','og:image','og:type'):
        if not meta.get(key,'').strip():
            problem(route, f'missing {key}')
    if len(doc.select('meta[name="description"]'))!=1:
        problem(route, 'missing/duplicate description')
    descriptions[clean(meta.get('description',''))].add(route)
    if route in indexable and meta.get('og:url')!=BASE+route:
        problem(route, 'og:url does not match URL')
    for key in ('og:image','twitter:image'):
        if key in meta:
            if not meta[key].startswith('https://'):
                problem(route, f'nonabsolute {key}')
            check_url(route,meta[key],key)
    if route in indexable and route not in schemas:
        warnings.append(f'{route} no structured data')
    if route in indexable and doc.select('img:not([alt])'):
        warnings.append(f'{route} missing alt attributes')

for name, mapping in [('title',titles),('description',descriptions)]:
    for value, paths in mapping.items():
        if len(paths)>1:
            problem(', '.join(sorted(paths)), 'duplicate '+name)
for route in (set(LEGACY)-redirected) | (EDITIONS - set(documents)):
    problem(route,'expected legacy redirect or original edition absent')

# Search bot access, static discovery and XML.
robots=RobotFileParser()
robots.parse((ROOT/'robots.txt').read_text().splitlines())
if BASE+'/sitemap.xml' not in (robots.site_maps() or []):
    problem('robots.txt','missing sitemap directive')
for bot in ('Googlebot','bingbot','OAI-SearchBot'):
    blocked=[r for r in indexable if not robots.can_fetch(bot,BASE+r)]
    if blocked:problem('robots.txt',f'{bot} blocked on {len(blocked)} URLs')
sitemap=ET.parse(ROOT/'sitemap.xml')
urls=[n.text for n in sitemap.findall('{*}url/{*}loc')]
if len(urls)!=len(set(urls)):problem('sitemap.xml','duplicate entries')
for path in sorted(({BASE+r for r in indexable}) ^ set(urls)):
    problem('sitemap.xml',('unexpected ' if path in urls else 'missing ')+path)
for t in sitemap.findall('{*}url/{*}lastmod'):
    try: datetime.fromisoformat(t.text.replace('Z','+00:00'))
    except (ValueError,AttributeError):problem('sitemap.xml','bad lastmod')
for n in sitemap.findall('.//{http://www.google.com/schemas/sitemap-image/1.1}loc'):
    check_url('/sitemap.xml',n.text,'sitemap image')
feed=ET.parse(ROOT/'feed.xml')
entries=feed.findall('{*}entry')
seen=set()
for e in entries:
    for key in ('title','id','updated'):
        if not e.findtext('{*}'+key):problem('feed.xml','missing '+key)
    ident=e.findtext('{*}id')
    if ident in seen:problem('feed.xml','duplicate '+str(ident))
    seen.add(ident)
    for node in e.findall('{*}link'):
        check_url('/feed.xml',node.get('href'),'Atom link')
article_ids={BASE+r for r in indexable if re.fullmatch('/writing/[^/]+/',r)}
for value in article_ids-seen:
    warnings.append('feed excludes '+value)
# Preserve public attribution both on the page and in machine-readable citations.
risk_post = 'https://stripe.dev/blog/training-llms-for-risk-assessment'
follow_up = 'https://stripe.dev/blog/learning-from-explanations'
agent_post = 'https://aws.amazon.com/blogs/machine-learning/production-grade-ai-agents-for-financial-compliance-lessons-from-stripe/'
for route, required in {
    '/about/': {risk_post, agent_post},
    '/cv/': {risk_post, agent_post},
    '/guides/foundation-models/': {risk_post, follow_up, agent_post},
    '/writing/fine-tuning-for-risk-assessment/': {risk_post, follow_up},
    '/writing/stripe-compliance-agents/': {agent_post},
}.items():
    if route not in documents:
        problem(route, 'missing page with public sources')
        continue
    doc = documents[route]
    visible = {a['href'].split('#')[0] for a in doc.select('main a[href]')}
    for missing in required - visible:
        problem(route, 'missing public link ' + missing)
    if route.startswith(('/guides/', '/writing/')):
        cited = set()
        for script in doc.select('script[type="application/ld+json"]'):
            for node in schema_objects(json.loads(script.string)):
                if isinstance(node.get('citation'), list):
                    cited.update(u for u in node['citation'] if isinstance(u, str))
        for missing in required - cited:
            problem(route, 'missing public citation ' + missing)

reachable={'/':0}
q=deque(reachable)
while q:
    route=q.popleft()
    for target in links[route]:
        if target in reachable or target in excluded|redirected:
            continue
        reachable[target]=reachable[route]+1
        q.append(target)
for route in (indexable|mirrored)-reachable.keys():
    problem(route, 'not reachable via static anchors from home')
print(f'{len(files)} HTML · {len(indexable)} indexable · {len(redirected)} redirects · {len(excluded)} excluded · {len(mirrored)} original-domain canonicals · {len(EDITIONS & set(documents))} standalone editions')
print(f'{len(urls)} sitemap entries · {len(entries)} Atom entries · {len(reachable)} reachable URLs · max {max(reachable.values())} clicks · {len(schemas & indexable)} local pages with JSON-LD')
print(f'{len(external)} distinct external references recorded (not fetched). Structured data types: {dict(tags)}')
print(f'{len(issues)} errors, {len(warnings)} advisory notes')
for e in issues[:60]: print('ERROR',e)
for e in warnings[:12]:print('NOTE',e)
if issues:raise SystemExit(1)
