#!/usr/bin/env python3
"""Read-only smoke test of every live HOP site and waymarkmobility.com.

    npm run hop:smoke        (or: python3 -I scripts/smoke-sites.py)

Loads every page and the files it uses, checks TLS and redirects, robots/sitemap, and that each API
answers without crashing. It never signs in or submits a form, so it creates no requests, accounts
or emails. Exit code 1 if anything fails.
"""
import json, re, ssl, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlparse

UA = {"User-Agent": "hop-smoke-test/1.0"}
CTX = ssl.create_default_context(cafile="/etc/ssl/cert.pem") if sys.platform == "darwin" else ssl.create_default_context()
HTTPS = urllib.request.HTTPSHandler(context=CTX)
follow = urllib.request.build_opener(HTTPS)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


nofollow = urllib.request.build_opener(NoRedirect, HTTPS)


def get(url, redirects=True):
    try:
        r = (follow if redirects else nofollow).open(urllib.request.Request(url, headers=UA), timeout=25)
        return r.status, r.headers, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read() if e.fp else b""
    except Exception as e:
        return 0, {}, str(e).encode()


fails, passes = [], 0


def check(name, ok, detail=""):
    global passes
    if ok:
        passes += 1
    else:
        fails.append(f"{name}: {detail}")
        print(f"FAIL {name}  [{detail}]")


def page_assets(site, pages):
    paths = set()
    for p in pages:
        _, _, body = get(site + p)
        for ref in re.findall(r'(?:src|href)="([^"#]+)"', body.decode("utf8", "ignore")):
            if ref.startswith(("mailto:", "tel:", "data:", "javascript:")):
                continue
            u = urljoin(site + p, ref)
            if urlparse(u).netloc == urlparse(site).netloc:
                paths.add(urlparse(u).path)
    with ThreadPoolExecutor(12) as ex:
        bad = [f"{p} {s}" for p, s in ex.map(lambda p: (p, get(site + p)[0]), sorted(paths)) if s != 200]
    return len(paths), bad


def sitemap(site):
    s, _, b = get(site + "/sitemap.xml")
    check(f"{site} sitemap.xml", s == 200 and b"<urlset" in b, s)
    for loc in re.findall(rb"<loc>([^<]+)</loc>", b):
        s2 = get(loc.decode())[0]
        check(f"sitemap url {loc.decode()}", s2 == 200, s2)


def redirect(src, dest_contains):
    s, h, _ = get(src, redirects=False)
    check(f"{src} redirects", s in (301, 302, 307, 308) and dest_contains in (h.get("Location") or ""), f"{s} {h.get('Location') if h else ''}")


# --- www.hopserves.com -------------------------------------------------------------------------
print("www.hopserves.com")
W = "https://www.hopserves.com"
for p in ["/", "/how-it-works", "/healthcare", "/organizations", "/concierge", "/portal", "/request", "/contact"]:
    check(f"www page {p}", get(W + p)[0] == 200)
_, _, home = get(W + "/")
bundles = re.findall(r"/assets/[^\"]+\.(?:js|css)", home.decode())
js = b""
for a in bundles:
    s, _, b = get(W + a)
    check(f"www asset {a}", s == 200, s)
    if a.endswith(".js"):
        js += b
check("www robots.txt", get(W + "/robots.txt")[0] == 200)
sitemap(W)
redirect("https://hopserves.com/", "www.hopserves.com")
redirect("http://www.hopserves.com/", "https://")
for api in ["/api/inquiry", "/api/request"]:
    s = get(W + api)[0]
    check(f"www GET {api} handled", s in (400, 404, 405), s)
for host in ["hop-client", "concierge", "hop-console", "concierge-rep-app", "hop-facility"]:
    check(f"www links to {host}", f"{host}.hopserves.com".encode() in js, "not in bundle")
check("www phone 845-912-SERV", b"912-SERV" in js, "missing")

# --- the five portals --------------------------------------------------------------------------
PORTALS = {"hop-client": True, "concierge": True, "hop-console": False, "concierge-rep-app": False, "hop-facility": False}
for host, signup in PORTALS.items():
    print(f"{host}.hopserves.com")
    P = f"https://{host}.hopserves.com"
    pages = ["/login", "/set-password"] + (["/signup"] if signup else [])
    for p in pages:
        check(f"{host} page {p}", get(P + p)[0] == 200)
    check(f"{host} / (signed out)", get(P + "/", redirects=False)[0] in (200, 302, 307, 308))
    n, bad = page_assets(P, pages)
    check(f"{host} {n} assets", not bad, "; ".join(bad[:5]))
    s, _, b = get(P + "/robots.txt")
    check(f"{host} robots disallow", s == 200 and b"Disallow: /" in b, s)
    s, _, b = get(P + "/api/auth?action=me")
    check(f"{host} auth API (signed out = 401)", s == 401, f"{s} {b[:80]}")
    s = get(P + "/api/auth?action=bogus")[0]
    check(f"{host} auth API bad action (no 500)", 0 < s < 500, s)
    if host == "hop-client":
        s, _, b = get(P + "/api/auth?action=facilities")
        try:
            n = len(json.loads(b)["facilities"])
        except Exception:
            n = 0
        check("hop-client sign-up hospital list", s == 200 and n > 0, f"{s} {n}")

# --- waymarkmobility.com -----------------------------------------------------------------------
print("waymarkmobility.com")
M = "https://waymarkmobility.com"
pages = ["/", "/local-rides", "/airport-transfers", "/senior-transportation", "/corporate-transportation", "/medical-transportation", "/terms"]
for p in pages:
    s, _, b = get(M + p)
    check(f"waymark page {p}", s == 200, s)
    check(f"waymark phone on {p}", b"8459126275" in b, "missing")
n, bad = page_assets(M, pages)
check(f"waymark {n} assets", not bad, "; ".join(bad[:8]))
check("waymark robots.txt", get(M + "/robots.txt")[0] == 200)
sitemap(M)
redirect("https://www.waymarkmobility.com/", "waymarkmobility.com")
redirect("https://waymark-mobility.vercel.app/", "waymarkmobility.com")
check("waymark booking API (GET = 405)", get(M + "/api/book")[0] == 405)
_, _, html = get(M + "/")
m = re.search(rb'ld\+json">(.*?)</script>', html, re.S)
try:
    check("waymark structured data phone", json.loads(m.group(1)).get("telephone") == "+1-845-912-6275")
except Exception as e:
    check("waymark structured data", False, e)
check("waymark: no 'Hudson Valley Concierge'", b"Hudson Valley Concierge" not in html, "found")

print(f"\n{passes} passed, {len(fails)} failed")
for f in fails:
    print("  FAIL", f)
sys.exit(1 if fails else 0)
