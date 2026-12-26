#!/usr/bin/env python3
"""Enforce Avelune's offline-first product boundary in first-party code and Android config."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOTS = (ROOT / "app", ROOT / "src")
NETWORK_PATTERNS = {
    "fetch API": re.compile(r"\bfetch\s*\("),
    "XMLHttpRequest": re.compile(r"\bXMLHttpRequest\b"),
    "WebSocket": re.compile(r"\bWebSocket\b"),
    "Axios": re.compile(r"\baxios\b", re.IGNORECASE),
    "remote URL": re.compile(r"https?://", re.IGNORECASE),
    "server-side event stream": re.compile(r"\bEventSource\b"),
}
FORBIDDEN_PACKAGES = (
    "axios", "firebase", "@firebase/", "supabase", "@supabase/",
    "@sentry/", "posthog", "mixpanel", "amplitude", "segment",
    "react-native-firebase", "appcenter",
)


def source_files():
    for root in SOURCE_ROOTS:
        if root.exists():
            yield from sorted(path for path in root.rglob("*") if path.suffix in {".ts", ".tsx", ".js", ".jsx"})


def find_policy_violations() -> list[str]:
    violations: list[str] = []
    for path in source_files():
        content = path.read_text(encoding="utf-8")
        for label, pattern in NETWORK_PATTERNS.items():
            if pattern.search(content):
                violations.append(f"{path.relative_to(ROOT)}: network capability detected ({label})")

    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    dependencies = {**package.get("dependencies", {}), **package.get("devDependencies", {})}
    for package_name in dependencies:
        if any(package_name == blocked or package_name.startswith(blocked) for blocked in FORBIDDEN_PACKAGES):
            violations.append(f"package.json: network/telemetry dependency is not allowed ({package_name})")

    app_config = json.loads((ROOT / "app.json").read_text(encoding="utf-8"))["expo"]
    blocked = app_config.get("android", {}).get("blockedPermissions", [])
    if "android.permission.INTERNET" not in blocked:
        violations.append("app.json: Android INTERNET permission must be blocked for the offline-first release")

    return violations


def main() -> int:
    violations = find_policy_violations()
    if violations:
        print("Offline-first policy FAILED:")
        for item in violations:
            print(f" - {item}")
        return 1
    print("Offline-first policy passed: no first-party network APIs, remote URLs, telemetry SDKs or Android INTERNET permission.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
