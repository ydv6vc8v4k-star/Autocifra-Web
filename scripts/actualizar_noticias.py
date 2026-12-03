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
    by_link = {}
    for category, term in FEEDS.items():
        try:
            articles = fetch_feed(category, term)
        except (OSError, ET.ParseError) as error:
            print(f"Error en feed {category}: {error}")
            continue
        print(f"{category}: {len(articles)} noticias")
        for article in articles:
            by_link.setdefault(article["link"], article)
    if not by_link:
        raise RuntimeError("No se recibieron noticias. Se conserva el último archivo válido.")
    articles = sorted(by_link.values(), key=lambda item: item["pubDate"], reverse=True)[:60]
    data = {"updated": datetime.now(timezone.utc).isoformat(),
            "count": len(articles), "noticias": articles}
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
