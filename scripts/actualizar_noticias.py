import json
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlencode

OUTPUT = Path(__file__).resolve().parent.parent / "noticias.json"
FEEDS = {
    "Coches": "coches motor España",
    "Motos": "motos motociclismo España",
    "Competición": "Fórmula 1 OR MotoGP OR rally",
    "Tecnología": "coches eléctricos tecnología motor",
}


def fetch_feed(category, term):
    query = urlencode({"q": term, "hl": "es", "gl": "ES", "ceid": "ES:es"})
    request = urllib.request.Request(
        "https://news.google.com/rss/search?" + query,
        headers={"User-Agent": "AutoCifra/1.0 (news reader)"},
    )
    with urllib.request.urlopen(request, timeout=20) as response:
        root = ET.fromstring(response.read())
    articles = []
    for item in root.findall(".//item"):
        title = " ".join(item.findtext("title", "").split())
        link = item.findtext("link", "").strip()
        if not title or not link.startswith("https://"):
            continue
        try:
            date = parsedate_to_datetime(item.findtext("pubDate", ""))
            if date.tzinfo is None:
                date = date.replace(tzinfo=timezone.utc)
            date = date.astimezone(timezone.utc).isoformat()
        except (ValueError, TypeError, OverflowError):
            date = ""
        articles.append({"title": title, "link": link,
                         "source": item.findtext("source", "Google News"),
                         "pubDate": date, "category": category})
    return articles


def main():
    by_category = {}
    for category, term in FEEDS.items():
        try:
            articles = fetch_feed(category, term)
        except (OSError, ET.ParseError) as error:
            print(f"Error en feed {category}: {error}")
            continue
        latest = sorted(articles, key=lambda item: item["pubDate"], reverse=True)
        unique = {item["link"]: item for item in reversed(latest)}
        by_category[category] = sorted(unique.values(), key=lambda item: item["pubDate"], reverse=True)[:12]
        print(f"{category}: {len(by_category[category])} noticias")
    if not any(by_category.values()):
        raise RuntimeError("No se recibieron noticias. Se conserva el último archivo válido.")
    previous = json.loads(OUTPUT.read_text(encoding="utf-8")).get("noticias", []) if OUTPUT.exists() else []
    for category in FEEDS:
        if not by_category.get(category):
            by_category[category] = [item for item in previous if item.get("category") == category][:12]
    articles = [item for category in FEEDS for item in by_category[category]]
    data = {"updated": datetime.now(timezone.utc).isoformat(),
            "count": len(articles), "noticias": articles}
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
