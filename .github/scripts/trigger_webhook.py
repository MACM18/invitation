#!/usr/bin/env python3
"""Trigger the configured Dokploy Application deployment webhook."""

from __future__ import annotations

import os
import sys
import urllib.error
import urllib.parse
import urllib.request


def main() -> int:
    url = os.environ.get("DOKPLOY_WEBHOOK_URL", "")
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
        sys.stderr.write("Set DOKPLOY_WEBHOOK_URL to a valid HTTPS Dokploy webhook URL.\n")
        return 1

    request = urllib.request.Request(
        url,
        data=b"",
        method="POST",
        headers={
            "User-Agent": "catholic-wedding-invitation-deploy/1.0",
            "Accept": "application/json, text/plain, */*",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            sys.stdout.write(f"Dokploy webhook accepted: HTTP {response.status}\n")
            return 0
    except urllib.error.HTTPError as error:
        sys.stderr.write(f"Dokploy webhook failed: HTTP {error.code}\n")
    except urllib.error.URLError:
        sys.stderr.write("Dokploy webhook request failed.\n")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
