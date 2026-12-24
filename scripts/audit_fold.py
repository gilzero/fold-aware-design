#!/usr/bin/env python3
# @file: audit_fold.py
# @desc: scan source for fold breaking patterns
"""Scan app or web source for patterns that break on foldable devices.

Usage:
    python3 audit_fold.py <path> [<path> ...] [--json] [--fail-on high|medium|low]

Standard library only, read-only. Exit code is 0 unless --fail-on is given and
a finding at or above that severity exists (1), or a path is missing (2).
Suppress one line with a trailing comment containing: fold-audit:ignore

These are text patterns. Each hit needs a look before it is reported as a bug,
and a clean run doesn't show that an app behaves well when folded.
"""
import argparse
import json
import os
import re
import sys

SEVERITY = {"high": 3, "medium": 2, "low": 1}
SKIP_DIRS = {
    ".git", "node_modules", "build", "dist", "out", "DerivedData", "Pods", "Carthage",
    ".gradle", ".idea", ".build", ".next", "vendor", "coverage", ".dart_tool", "__pycache__",
}
MAX_BYTES = 2_000_000

SWIFT = {".swift", ".m", ".mm"}
KOTLIN = {".kt", ".java"}
ARKTS = {".ets"}
MANIFEST = {".xml"}
CSS = {".css", ".scss", ".sass", ".less", ".pcss", ".html", ".vue", ".svelte", ".astro"}
JS = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".html", ".vue", ".svelte", ".astro"}
DART = {".dart"}

# id, extensions, severity, layer, regex, problem, fix
RULES = [
    # iOS
    ("ios-screen-size", SWIFT, "high", "resizes",
     r"UIScreen\.main\b|\[UIScreen mainScreen\]",
     "Reads the physical screen. Wrong in Split View and after opening or closing.",
     "Use the container's geometry, view.bounds, or the window scene's geometry."),
    ("ios-idiom", SWIFT, "medium", "resizes",
     r"userInterfaceIdiom|UI_USER_INTERFACE_IDIOM",
     "iPhone Duo reports the phone idiom on both displays, so this can't pick a layout.",
     "Use horizontalSizeClass / verticalSizeClass."),
    ("ios-orientation", SWIFT, "medium", "resizes",
     r"UIDevice\.current\.orientation|\.interfaceOrientation\b|statusBarOrientation",
     "Orientation doesn't describe the available space on a folding device.",
     "Use size classes or the container's aspect ratio."),
    ("ios-raw-bars", SWIFT, "medium", "resizes",
     r"\b(?:UIToolbar|UINavigationBar|UITabBar)\s*\(",
     "Standalone bars aren't moved to the side on iPhone Duo.",
     "Use the bars that navigation and tab containers provide."),
    ("ios-fixed-width", SWIFT, "low", "resizes",
     r"\.frame\(\s*width:\s*(?:3[2-9]\d|[4-9]\d\d|\d{4,})(?:\.\d+)?\s*[,)]",
     "Fixed width close to a full phone screen.",
     "Size from the container, or use maxWidth."),
    ("ios-hinge", SWIFT, "low", "fold-safe",
     r"\.onHingeChange\b|\bUIHingeInteraction\b",
     "Hinge data is for effects. Check that it doesn't choose or size a layout.",
     "For layout use ArrangementView or active .division reserved regions."),
    ("ios-size-branch", SWIFT, "medium", "resizes",
     r"\bif\b[^{\n]*\b(?:horizontalSizeClass|verticalSizeClass|sizeClass)\s*[=!]=",
     "Views on each side of this branch have separate identities, so their @State resets on opening or closing.",
     "Use one container for both sizes, or keep the state above the branch."),
    # Android
    ("android-not-resizable", MANIFEST, "high", "resizes",
     r"resizeableActivity\s*=\s*\"false\"",
     "Letterboxes on inner displays and blocks split screen. Ignored on large displays when targeting API 37.",
     "Remove it and support resizing."),
    ("android-orientation-lock", MANIFEST, "high", "resizes",
     (r"screenOrientation\s*=\s*\"(?:portrait|landscape|reversePortrait|reverseLandscape|sensorPortrait"
      r"|sensorLandscape|userPortrait|userLandscape|nosensor|locked)\""),
     "Orientation lock. Behaves differently on the outer and inner displays, so the app jumps on unfolding.",
     "Remove it. Games can be an exception."),
    ("android-resize-optout", MANIFEST, "high", "resizes",
     r"PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY",
     "Temporary opt-out from Android 16 that no longer works when targeting API 37.",
     "Remove it and support resizing."),
    ("android-aspect-limit", MANIFEST, "medium", "resizes",
     r"android:(?:max|min)AspectRatio\s*=|android\.max_aspect",
     "Aspect ratio limit letterboxes on foldables.",
     "Remove it."),
    ("android-orientation-code", KOTLIN, "medium", "resizes",
     r"setRequestedOrientation\s*\(|\brequestedOrientation\s*=[^=]",
     "Orientation forced in code.",
     "Lay out for the window size instead."),
    ("android-screen-metrics", KOTLIN, "high", "resizes",
     (r"\bdefaultDisplay\b|getDefaultDisplay\(\)|getRealMetrics|getRealSize|displayMetrics\.(?:width|height)Pixels"
      r"|getDisplayMetrics\(\)\.(?:width|height)Pixels|maximumWindowMetrics"),
     "Reads display size, not window size.",
     "Use currentWindowAdaptiveInfoV2() or WindowMetricsCalculator's current metrics."),
    ("android-config-size", KOTLIN, "medium", "resizes",
     r"(?:screenWidthDp|screenHeightDp|smallestScreenWidthDp)\b|\bisTablet\b",
     "Device-size or tablet check used in place of the window size class.",
     "Use WindowSizeClass breakpoints."),
    ("android-player-in-composition", KOTLIN, "high", "resizes",
     r"\bremember\s*(?:\([^)]*\))?\s*\{[^}]{0,200}\b(?:ExoPlayer|MediaPlayer|MediaController)\b",
     "The player is recreated when folding recreates the activity, so playback restarts.",
     "Own it in a ViewModel or a media service."),
    ("android-unsaved-state", KOTLIN, "low", "resizes",
     r"\bremember\s*\{\s*mutableStateOf(?!<(?:Int)?(?:Offset|Rect|Size)\b)(?:<[^>\n]*\?>+)?\(\s*(?:\"\"|null)\s*\)",
     "Text or a selection held in remember is lost when folding recreates the activity.",
     "Use rememberSaveable, or a ViewModel with SavedStateHandle."),
    ("android-hinge-angle", KOTLIN, "medium", "fold-safe",
     r"TYPE_HINGE_ANGLE",
     "Hinge sensor range and accuracy vary by device.",
     "Use FoldingFeature state and orientation for layout."),
    # Native ArkUI
    ("arkui-first-crease", ARKTS, "medium", "fold-safe",
     r"\bcreaseRects\s*(?:\?\.)?\s*\[\s*0\s*\]",
     "The first crease may be outside the pane or another crease may cross it.",
     "Check every relevant rectangle on the window's display, including an empty result."),
    ("arkui-display-size", ARKTS, "medium", "resizes",
     r"\bdisplay\.getDefaultDisplaySync\(\)\s*\??\.(?:width|height)\b",
     "Default display dimensions can exceed the current app window.",
     "For layout, measure the current window or component and update it on resize."),
    # WeChat Mini Programs
    ("wechat-screen-size", JS, "medium", "resizes",
     (r"\bwx\.(?:getWindowInfo|getSystemInfoSync)\(\)\s*\??\.screen(?:Width|Height)\b"
      r"|\{[^{}]{0,240}?\bscreen(?:Width|Height)\b[^{}]{0,240}\}\s*=\s*wx\.(?:getWindowInfo|getSystemInfoSync)\(\)"),
     "Screen dimensions can differ from the Mini Program's available space.",
     "For layout, refresh windowWidth and windowHeight on page show and resize."),
    ("wechat-remove-all-listeners", JS, "medium", "resizes",
     r"\bwx\.off(?:FoldStateChange|WindowResize)\s*\(\s*\)",
     "Removing every listener can stop other pages responding to window or fold changes.",
     "Unsubscribe only the callback registered by this page."),
    # Web
    ("web-legacy-fold-css", CSS, "high", "fold-safe",
     r"@media[^{]*\((?:screen-spanning|spanning|screen-fold-posture)\s*:|env\(\s*fold-",
     "Draft syntax that current browsers don't support.",
     "Use horizontal-/vertical-viewport-segments and env(viewport-segment-*)."),
    ("web-legacy-fold-js", JS, "high", "fold-safe",
     r"getWindowSegments\s*\(|visualViewport\??\.segments",
     "Draft API that current browsers don't support.",
     "Use window.viewport?.segments."),
    ("web-ua-sniff", JS, "medium", "resizes",
     r"(?i)(?:userAgent|navigator\.platform).{0,120}(?:fold|SM-F\d|duo)|(?:SM-F9\d\d|Galaxy Fold|iPhone Duo).{0,120}userAgent",
     "Detects a device by name.",
     "Use width queries, then feature detection."),
    ("web-segment-no-fallback", CSS, "low", "fold-safe",
     r"env\(\s*viewport-segment-(?:width|height|top|right|bottom|left)\s+\d\s+\d\s*\)",
     "env() without a fallback becomes invalid where segments aren't supported.",
     "Add one: env(viewport-segment-width 0 0, 1fr)."),
    # Cross-platform
    ("rn-dimensions", JS, "medium", "resizes",
     r"Dimensions\.get\(\s*['\"](?:window|screen)['\"]\s*\)",
     "Read once and stale after unfolding, or reads the whole screen.",
     "Use useWindowDimensions()."),
    ("flutter-orientation-lock", DART, "medium", "resizes",
     r"setPreferredOrientations\s*\(",
     "Orientation lock.",
     "Lay out from MediaQuery size and display features."),
]
COMPILED = [(i, e, s, l, re.compile(r), p, f) for i, e, s, l, r, p, f in RULES]
IOS_271 = re.compile(
    r"\bArrangementView\b|\bUIArrangementViewController\b|\breservedRegions\s*\(|\.onHingeChange\b"
    r"|\bUIHingeInteraction\b|\btoolbarVerticalEdge\b|\bverticalBarEdge\b")
IOS_GATE = re.compile(r"[#@]available\s*\(\s*iOS\s+(?:27\.[1-9]|2[89]|[3-9]\d)")


def strip_comments(text, ext):
    """Blank out comments while keeping line numbers. Leaves string contents alone."""
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))
    if ext in {".xml", ".html", ".vue", ".svelte", ".astro"}:
        text = re.sub(r"<!--.*?-->", blank, text, flags=re.DOTALL)
    if ext != ".xml":
        text = re.sub(r"/\*.*?\*/", blank, text, flags=re.DOTALL)
        if ext not in {".css"}:
            text = re.sub(r"(?m)(?<![:\"'])//[^\n]*", blank, text)
    return text


def finding(rule, severity, layer, path, line, code, problem, fix):
    return {"rule": rule, "severity": severity, "layer": layer, "file": path, "line": line,
            "code": code.strip()[:160], "problem": problem, "fix": fix}


def scan_text(text, path):
    ext = os.path.splitext(path)[1].lower()
    raw = text.splitlines()
    clean = strip_comments(text, ext)
    out = []

    def add(rule, severity, layer, pos, problem, fix):
        n = clean.count("\n", 0, pos) + 1
        code = raw[n - 1] if n <= len(raw) else ""
        if "fold-audit:ignore" not in code:
            out.append(finding(rule, severity, layer, path, n, code, problem, fix))

    for rule, exts, severity, layer, rx, problem, fix in COMPILED:
        if ext in exts:
            seen = set()
            for m in rx.finditer(clean):
                n = clean.count("\n", 0, m.start())
                if n not in seen:
                    seen.add(n)
                    add(rule, severity, layer, m.start(), problem, fix)

    if ext in SWIFT:
        m = IOS_271.search(clean)
        if m and not IOS_GATE.search(clean):
            add("ios-ungated-api", "medium", "resizes", m.start(),
                "Uses an iOS 27.1 API with no availability check in this file.",
                "Gate with #available(iOS 27.1, *), or confirm the deployment target is 27.1 or later.")
    if ext in KOTLIN:
        m = re.search(r"\bHALF_OPENED\b", clean)
        if m and not re.search(r"\.orientation\b|Orientation\.|getOrientation\(", clean):
            add("android-posture-no-orientation", "medium", "fold-safe", m.start(),
                "Checks half-open but never the fold's orientation, so tabletop and book get the same layout.",
                "Also check FoldingFeature.orientation.")
        for m in re.finditer(r"(?:fun|void)\s+onPause\s*\(", clean):
            body = clean[m.end():m.end() + 600]
            stop = re.search(r"\n\s*(?:override|public|protected|private|fun)\b", body)
            body = body[:stop.start()] if stop else body
            if re.search(r"(?i)(?:player|camera)\w*\??\.(?:pause|stop|release|close|unbindAll)\s*\(", body):
                add("android-onpause-media", "medium", "resizes", m.start(),
                    "Stops media in onPause, but a visible app can be paused.",
                    "Check visibility, configuration changes and background policy before stopping playback or camera access.")
    if os.path.basename(path) == "app.json":
        # Expo and other runtimes also use app.json.
        root = os.path.dirname(path)
        if any(os.path.isfile(os.path.join(root, name)) for name in ("app.wxss", "project.config.json")):
            try:
                config = json.loads(text)
            except json.JSONDecodeError:
                print(f"Skipped WeChat configuration check for invalid JSON in {path}", file=sys.stderr)
            else:
                if (isinstance(config, dict) and isinstance(config.get("pages"), list)
                        and config.get("resizable") is not True):
                    add("wechat-resizable", "medium", "resizes", text.index("{"),
                        "The Mini Program has no enabled root resizable setting.",
                        'Set "resizable": true at the root of app.json and test narrow and wide windows.')
    if os.path.basename(path) == "app.json" or os.path.basename(path).startswith("app.config."):
        for m in re.finditer(r"[\"']?orientation[\"']?\s*:\s*[\"'](?:portrait|landscape)[\"']", clean):
            add("expo-orientation-lock", "medium", "resizes", m.start(),
                "Orientation lock.", "Use \"default\" and lay out for the window size.")
    return out


def walk(root):
    if os.path.isfile(root):
        yield root
        return
    for base, dirs, files in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for name in sorted(files):
            yield os.path.join(base, name)


def main():
    ap = argparse.ArgumentParser(description="Find patterns that break on foldable devices.")
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--fail-on", choices=list(SEVERITY))
    args = ap.parse_args()

    for p in args.paths:
        if not os.path.exists(p):
            print(f"No such path: {p}", file=sys.stderr)
            return 2

    known = set().union(*(e for _, e, *_ in COMPILED))
    findings, scanned = [], 0
    for root in args.paths:
        for path in walk(root):
            name = os.path.basename(path)
            if os.path.splitext(name)[1].lower() not in known and name != "app.json":
                continue
            try:
                if os.path.getsize(path) > MAX_BYTES or ".min." in name:
                    continue
                with open(path, encoding="utf-8", errors="replace") as fh:
                    text = fh.read()
            except OSError as err:
                print(f"Skipped {path}: {err}", file=sys.stderr)
                continue
            scanned += 1
            findings.extend(scan_text(text, path))

    findings.sort(key=lambda f: (-SEVERITY[f["severity"]], f["file"], f["line"]))
    if args.json:
        print(json.dumps({"files_scanned": scanned, "findings": findings}, indent=2))
    else:
        for f in findings:
            print(f"[{f['severity'].upper()}] {f['file']}:{f['line']}  {f['rule']} ({f['layer']})")
            print(f"    {f['code']}\n    Problem: {f['problem']}\n    Fix: {f['fix']}")
        n = {s: sum(f["severity"] == s for f in findings) for s in SEVERITY}
        print(f"\n{scanned} files scanned. {n['high']} high, {n['medium']} medium, {n['low']} low.")
        if not scanned:
            print("No supported source files found. Check the path.")
    if args.fail_on and any(SEVERITY[f["severity"]] >= SEVERITY[args.fail_on] for f in findings):
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
