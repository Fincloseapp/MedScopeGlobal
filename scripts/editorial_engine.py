#!/usr/bin/env python3
"""
OPTIONAL offline helper for ViaLongeVita editorial drafts.

Publication path is Cloudflare Workers Cron on vialongevita-pay
(cloudflare/vlv-editorial-cron.js) → KV article:<slug>. This Python file is
NOT the live publisher and must not be wired to GitHub Actions.

Usage (local structure only, never required for deploy):
  python scripts/editorial_engine.py --dry-run
"""

from __future__ import annotations

import argparse
import sys


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    print(
        "Publikace běží na Cloudflare Workers Cron (vialongevita-pay), ne přes Actions ani tento skript.\n"
        "Moduly: cloudflare/vlv-editorial-cron.js + cloudflare/vlv-editorial-topics.js → KV ACCESS.\n"
        "Secret: Workers & Pages → vialongevita-pay → Variables and Secrets → API_ACCESS_TOKEN."
    )
    if args.dry_run:
        print("dry-run: OK (žádné API volání).")
        return
    print(
        "Pro živé generování spusťte cron na workeru, nebo volejte runEditorialPublish z edge.\n"
        "Tento skript záměrně nevolá Gemini.",
        file=sys.stderr,
    )
    raise SystemExit(2)


if __name__ == "__main__":
    main()
