#!/usr/bin/env python3
"""Package the browser scene as static files any web host can serve.

    python3.11 client/web/tools/package_web.py            # verify, then write dist/web/
    python3.11 client/web/tools/package_web.py --bundle   # optimized release (after npm ci)
    python3.11 client/web/tools/package_web.py --check    # verify only, write nothing
    python3.11 client/web/tools/package_web.py --out DIR  # write somewhere else
    python3.11 client/web/tools/package_web.py --project1 --out DIR  # portfolio release

The default package needs no build tools. The scene resolves every path from the
repository root (`main.js`: `new URL('../../../', import.meta.url)`), so the
package keeps repository paths: `viewer.json`, every file its `fetched` manifest
names, byte for byte, the core outputs it lists as `sources` (digest-checked too),
the Three.js and meshoptimizer licences that travel with their code, and
the 2D map the scene links to ("Open the map": `MAP`). The root `index.html` is
the scene itself, generated from the checked `scene.html` with a `<base>` so its
relative paths resolve from `client/web/` (`root_page`): the site's address is the
game, and `client/web/scene` still works. A root `_headers` file (Cloudflare
Pages and Workers static assets read it; other hosts ignore it) sets the caching
policy described at HEADERS.

Every file is checked against the sha256 `viewer.json` records BEFORE anything
is written. The scene refuses to start when one fetched file differs, so a
package with a single stale file is a broken deploy; this finds it here rather
than in a visitor's browser. If a source changed on purpose, regenerate the
manifest with `make_viewer_data.py` first. Release mode uses the esbuild already
installed with Wrangler to bundle JavaScript and minify inline CSS. Its manifest
records the generated files and preserves the world data digests.

The output folder is replaced only when it is empty or was written by this
script (it carries `MARKER`); any other folder is refused, never deleted.
No network access is needed to package.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import io
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
from array import array
from pathlib import Path, PurePosixPath

REPO = Path(__file__).resolve().parents[3]
MANIFEST = "client/web/data/viewer.json"
ENTRY = "client/web/scene.html"
MAP_PAGE = "client/web/index.html"
PACKED = "shared/geometry/packed.json"   # tools/pack_meshopt.py's record
EXTRAS = ("client/web/vendor/LICENSE.three", "client/web/vendor/LICENSE.meshoptimizer")
# The 2D map (`client/web/index.html`), linked from the scene: its page, the modules
# `src/main.js` imports, and what it fetches. Files the manifest already names are
# packaged once. client/web/tests/test_package_web.py walks the imports and fetches
# and fails if this list misses one.
MAP = (
    MAP_PAGE,
    "client/web/src/main.js", "client/web/src/geometry.js", "client/web/src/scene.js",
    "client/web/src/draw.js", "client/web/src/stamp.js", "client/web/src/digest.js",
    "client/web/src/pyjson.js", "client/web/src/partition_id.js", "client/web/src/wave.js",
    "client/web/data/hillshade.png",
    "shared/world/worldmap.json", "shared/world/out/placement.json", "shared/world/out/world.json",
    "shared/world/out/ground_cover.json", "shared/world/out/fields_albedo.png",
    "shared/world/out/water_mask.png",
)
BASE = '<base href="client/web/">'
MARKER = ".tumbler-web-package"
MAX_ASSET_BYTES = 25 * 1024 * 1024
ASSET_PART_BYTES = 16 * 1024 * 1024
ASSET_PARTS_MAGIC = b"TUMBLER_ASSET_PARTS_V1\n"
WEB = PurePosixPath(ENTRY).parent
JOURNAL_ART = "art/loading/journal-hand-sketch-v1.png"
PROJECT1_ART = "art/loading/journal-neko-valley-v1.png"
BUNDLE_ENTRIES = {ENTRY: "src3d/main.js", MAP_PAGE: "src/main.js"}
# Every response is revalidated before use. World data has stable paths,
# and the scene refuses to start when any fetched file differs from
# viewer.json, so a browser holding last release's copy of one file would break
# the page; "immutable" or a long max-age is exactly wrong here. Revalidation
# is a cheap 304 against the ETag the host sends. This is Cloudflare Pages'
# default, stated so the policy is in the package rather than assumed.
HEADERS = """/*
  Cache-Control: public, max-age=0, must-revalidate
"""


class PackageError(Exception):
    pass


def root_page(scene: str) -> str:
    """`scene.html` as the site's root page: a `<base>` first in `<head>` makes its relative
    paths (`src3d/main.js`, the map link) resolve from `client/web/`. The scene finds its
    data from its own module URL, so nothing else depends on where the page is served."""
    if scene.count("<head>") != 1 or "<base" in scene:
        raise PackageError(f"{ENTRY} needs exactly one <head> and no <base> of its own")
    return scene.replace("<head>", f"<head>\n  {BASE}", 1)


def plain_relative(path: str) -> str:
    """A manifest path, refused unless it stays inside the repository."""
    pure = PurePosixPath(path)
    if not path or "\\" in path or pure.is_absolute() or ".." in pure.parts:
        raise PackageError(f"manifest path {path!r} is not a plain repository-relative path")
    return str(pure)


def verified_files(repo: Path) -> list[str]:
    """Every file the package holds, each checked; raises before anything is written."""
    manifest = json.loads((repo / MANIFEST).read_text(encoding="utf-8"))
    files, problems = [MANIFEST], []
    for entry in manifest["fetched"]:
        rel = plain_relative(entry["path"])
        source = repo / rel
        if not source.is_file():
            problems.append(f"{rel}: missing")
            continue
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        if digest != entry["sha256"]:
            problems.append(f"{rel}: sha256 {digest[:12]}, viewer.json says {entry['sha256'][:12]}")
        files.append(rel)
    # The core outputs the data was generated from; the 2D map re-checks their digests.
    for source in manifest.get("sources", []):
        rel = plain_relative(source["path"])
        if not (repo / rel).is_file():
            problems.append(f"{rel}: missing")
            continue
        digest = hashlib.sha256((repo / rel).read_bytes()).hexdigest()
        if not digest.startswith(source["sha256_12"]):
            problems.append(f"{rel}: sha256 {digest[:12]}, viewer.json says {source['sha256_12']}")
        if rel not in files:
            files.append(rel)
    # Meshopt-packed GLBs: players fetch the packed copy (listed above); the source and
    # the record (tools/pack_meshopt.py) ship too, because the published tests read them.
    if manifest.get("packed"):
        record = json.loads((repo / PACKED).read_text(encoding="utf-8"))["assets"]
        files.append(PACKED)
        for src in manifest["packed"]:
            rel = plain_relative(src)
            entry = record.get(rel.removeprefix("shared/geometry/"))
            if not (repo / rel).is_file() or entry is None:
                problems.append(f"{rel}: missing, or not in {PACKED}")
                continue
            if hashlib.sha256((repo / rel).read_bytes()).hexdigest() != entry["source_sha256"]:
                problems.append(f"{rel}: changed since it was packed; rerun tools/pack_meshopt.py")
            if rel not in files:
                files.append(rel)
    for extra in (*EXTRAS, *MAP):
        if not (repo / extra).is_file():
            problems.append(f"{extra}: missing")
        if extra not in files:
            files.append(extra)
    if ENTRY not in files:
        problems.append(f"{ENTRY} is not in the manifest")
    if problems:
        raise PackageError("nothing written; fix these first:\n  " + "\n  ".join(problems))
    return files


def bundle_files(repo: Path, files: list[str]) -> tuple[list[str], dict[str, bytes]]:
    """Build both browser entries from the same files allowed into the plain package."""
    esbuild = repo / "node_modules" / ".bin" / "esbuild"
    if not esbuild.is_file():
        raise PackageError("release bundling needs the esbuild installed with Wrangler; run npm ci in the publish checkout")
    generated: dict[str, bytes] = {}
    bundled: set[str] = set()
    allowed = set(files)
    try:
        with tempfile.TemporaryDirectory() as directory:
            bundle = Path(directory) / "bundle.js"
            metafile = Path(directory) / "meta.json"
            for page, script in BUNDLE_ENTRIES.items():
                entry = WEB / script
                subprocess.run(
                    [str(esbuild), str(entry), "--bundle", "--format=esm", "--minify",
                     f"--outfile={bundle}", f"--metafile={metafile}"],
                    check=True, cwd=repo,
                )
                graph = json.loads(metafile.read_text(encoding="utf-8"))
                inputs = set(graph["inputs"])
                if extra := inputs - allowed:
                    raise PackageError(f"{entry} imports files outside the verified package: {', '.join(sorted(extra))}")
                outputs = graph["outputs"]
                if len(outputs) != 1 or next(iter(outputs.values()))["imports"]:
                    raise PackageError(f"{entry} did not bundle into one self-contained module")
                bundled.update(path for path in inputs if PurePosixPath(path).suffix in {".js", ".mjs"})
                contents = bundle.read_bytes()
                digest = hashlib.sha256(contents).hexdigest()
                # main.js uses import.meta.url to find the repository root, so
                # the bundle stays at the original directory depth.
                name = entry.with_name(f"main-{digest[:16]}.js")
                if str(name) in allowed:
                    raise PackageError(f"generated bundle path collides with a source file: {name}")
                generated[str(name)] = contents
                html = (repo / page).read_text(encoding="utf-8")
                styles = list(re.finditer(r"<style>(.*?)</style>", html, re.DOTALL))
                if len(styles) != 1 or html.count(script) != 1:
                    raise PackageError(f"{page} needs one inline style and one reference to {script}")
                style = styles[0]
                css = subprocess.run(
                    [str(esbuild), "--loader=css", "--minify"], cwd=repo, check=True,
                    input=style[1], text=True, stdout=subprocess.PIPE,
                ).stdout.strip()
                html = html[:style.start(1)] + css + html[style.end(1):]
                generated[page] = html.replace(script, str(name.relative_to(WEB)), 1).encode()
    except (OSError, subprocess.CalledProcessError) as error:
        raise PackageError(f"web bundling failed: {error}") from error

    manifest = json.loads((repo / MANIFEST).read_text(encoding="utf-8"))
    replaced = bundled | generated.keys()
    manifest["fetched"] = sorted(
        [entry for entry in manifest["fetched"] if entry["path"] not in replaced]
        + [{"path": path, "sha256": hashlib.sha256(data).hexdigest()} for path, data in generated.items()],
        key=lambda entry: entry["path"],
    )
    generated[MANIFEST] = (json.dumps(manifest, indent=2) + "\n").encode()
    return [path for path in files if path not in replaced and path != MANIFEST], generated


def pack_grid(raw: bytes) -> tuple[bytes, int] | None:
    """A square float32 height grid, losslessly smaller: each value's bits less what its west, south and south-west
    neighbours foretell, zigzagged, split into byte planes and gzipped (31 -> 18 MB for the 24 km ground).
    Returns (bytes, grid width), or None for anything that is not a square grid. asset-bytes.js undoes it."""
    width = math.isqrt(len(raw) // 4)
    if len(raw) % 4 or width < 2 or width * width * 4 != len(raw):
        return None
    words = array("I", raw)
    if sys.byteorder == "big":
        words.byteswap()
    packed, below = array("I"), [0] * width
    for row in range(width):
        line = words[row * width:(row + 1) * width].tolist()
        deltas = [(v - w - s + sw) & 0xFFFFFFFF for v, w, s, sw in zip(line, [0, *line], below, [0, *below])]
        packed.extend([(d << 1 & 0xFFFFFFFF) ^ (0xFFFFFFFF if d >> 31 else 0) for d in deltas])
        below = line
    if sys.byteorder == "big":
        packed.byteswap()
    data = packed.tobytes()
    return gzip.compress(b"".join(data[plane::4] for plane in range(4)), 9, mtime=0), width


def write_package(
    repo: Path, out: Path, files: list[str], *, bundle: bool = False, project1: bool = False,
) -> int:
    """Copy `files` under `out`, keeping repository paths; returns the bytes copied."""
    generated: dict[str, bytes] = {}
    if bundle:
        files, generated = bundle_files(repo, files)
    scene = generated[ENTRY].decode() if bundle else (repo / ENTRY).read_text(encoding="utf-8")
    if project1:
        labels = {
            "Field journal / Tumbler": "Field journal / Neko Valley",
            'id="loading-title">Tumbler</h2>': 'id="loading-title">Neko Valley</h2>',
        }
        for original, branded in labels.items():
            if scene.count(original) != 1:
                raise PackageError(f"{ENTRY} needs one Project1 label source: {original}")
            scene = scene.replace(original, branded, 1)
        if scene.count(JOURNAL_ART) != 2:
            raise PackageError(f"{ENTRY} needs a Project1 journal image and preload")
        scene = scene.replace(JOURNAL_ART, PROJECT1_ART)
        generated[ENTRY] = scene.encode()
        original_art, project1_art = str(WEB / JOURNAL_ART), str(WEB / PROJECT1_ART)
        if original_art not in files or not (repo / project1_art).is_file():
            raise PackageError("Project1 needs both journal art sources")
        generated[project1_art] = (repo / project1_art).read_bytes()
        manifest = json.loads(generated[MANIFEST] if bundle else (repo / MANIFEST).read_bytes())
        for entry in manifest["fetched"]:
            if entry["path"] == original_art:
                entry["path"] = project1_art
            if entry["path"] == ENTRY:
                entry["sha256"] = hashlib.sha256(generated[ENTRY]).hexdigest()
            elif entry["path"] == project1_art:
                entry["sha256"] = hashlib.sha256(generated[project1_art]).hexdigest()
        manifest["fetched"].sort(key=lambda entry: entry["path"])
        generated[MANIFEST] = (json.dumps(manifest, indent=2) + "\n").encode()
        files = [path for path in files if path not in generated and path != original_art]
    for rel, data in generated.items():
        if len(data) > MAX_ASSET_BYTES:
            raise PackageError(f"generated file exceeds the host limit: {rel}")
    home = root_page(scene)
    # Large files remain neutral, byte-identical core output. Only this web
    # transport changes: every uploaded part stays below the static host's cap.
    # Models came first; the grown world's 8 m ground and its forest are larger still.
    split, packed = {}, {}
    for rel in files:
        source = repo / rel
        if source.stat().st_size > MAX_ASSET_BYTES:
            size, suffix, grid = source.stat().st_size, source.suffix, None
            if suffix == ".f32" and (smaller := pack_grid(source.read_bytes())) and len(smaller[0]) < size:
                packed[rel], grid = smaller[0], {"width": smaller[1], "byteLength": size}
                size = len(packed[rel])
            parts = [{"path": rel[: len(rel) - len(suffix)] + f".part-{i:03d}{suffix}", "byteLength": min(ASSET_PART_BYTES, size - offset)}
                     for i, offset in enumerate(range(0, size, ASSET_PART_BYTES))]
            if any(part["path"] in files or part["path"] in generated for part in parts):
                raise PackageError(f"file parts collide with a source path: {rel}")
            split[rel] = {"byteLength": size, "parts": parts, **({"grid": grid} if grid else {})}
    if out.exists() and any(out.iterdir()):
        if not (out / MARKER).is_file():
            raise PackageError(f"{out} is not empty and was not written by this script; refusing to replace it")
        shutil.rmtree(out)
    out.mkdir(parents=True, exist_ok=True)
    for rel in files:
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        if rel in split:
            descriptor = split[rel]
            with io.BytesIO(packed[rel]) if rel in packed else open(repo / rel, "rb") as stream:
                for part in descriptor["parts"]:
                    (out / part["path"]).write_bytes(stream.read(part["byteLength"]))
            target.write_bytes(ASSET_PARTS_MAGIC + json.dumps(descriptor, separators=(",", ":")).encode())
        else:
            shutil.copyfile(repo / rel, target)
    for rel, data in generated.items():
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    (out / "index.html").write_text(home, encoding="utf-8")
    (out / "_headers").write_text(HEADERS, encoding="utf-8")
    (out / MARKER).write_text("Written by client/web/tools/package_web.py; safe for it to replace.\n", encoding="utf-8")
    return sum(path.stat().st_size for path in out.rglob("*") if path.is_file())


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", type=Path, default=REPO / "dist" / "web", help="output folder (default: dist/web)")
    parser.add_argument("--project1", action="store_true", help="use the portfolio's Neko Valley loading journal")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="verify every file against viewer.json and write nothing")
    mode.add_argument("--bundle", action="store_true", help="bundle and minify the published JavaScript and CSS")
    args = parser.parse_args(argv)
    try:
        files = verified_files(REPO)
        if args.check:
            fetched = len(json.loads((REPO / MANIFEST).read_text(encoding="utf-8"))["fetched"])
            print(f"verified {fetched} fetched files against viewer.json, and the 2D map's {len(MAP)}; nothing written")
            return 0
        size = write_package(REPO, args.out.resolve(), files, bundle=args.bundle, project1=args.project1)
    except PackageError as error:
        print(error, file=sys.stderr)
        return 1
    print(f"packaged {len(files)} source files ({size / 1e6:.1f} MB) into {args.out}")
    print("upload its contents to the web root; the scene is at / (and /client/web/scene.html), the map at /client/web/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
