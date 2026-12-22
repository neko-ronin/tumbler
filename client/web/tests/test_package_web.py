"""client/web/tools/package_web.py: what it copies, and what it refuses to write.

    python3.11 -m unittest client.web.tests.test_package_web -v
"""
from __future__ import annotations
from unittest import mock

import hashlib
import importlib.util
import json
import subprocess
import struct
import math
import pathlib
import posixpath
import re
import tempfile
import unittest

REPO = pathlib.Path(__file__).resolve().parents[3]
_spec = importlib.util.spec_from_file_location("package_web_under_test", REPO / "client/web/tools/package_web.py")
assert _spec is not None and _spec.loader is not None
pw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pw)


def fake_repo(root: pathlib.Path, files: dict[str, bytes], manifest_paths: list[str] | None = None) -> None:
    """A repository holding `files`, the licence, and a viewer.json that names `manifest_paths` (default: all)."""
    extras = {path: b"MIT" for path in pw.EXTRAS}
    for rel, data in {**{m: b"map" for m in pw.MAP}, **files, **extras}.items():
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(data)
    fetched = [{"path": p, "sha256": hashlib.sha256(files.get(p, b"")).hexdigest()} for p in (manifest_paths or list(files))]
    (root / pw.MANIFEST).parent.mkdir(parents=True, exist_ok=True)
    (root / pw.MANIFEST).write_text(json.dumps({"fetched": fetched}))


class PackageWeb(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.repo = pathlib.Path(self.tmp.name) / "repo"
        self.out = pathlib.Path(self.tmp.name) / "dist"
        self.files = {pw.ENTRY: b"<!doctype html><html><head><title>t</title></head></html>",
                      "shared/activities/ride.js": b"export const r = 1;"}

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_it_keeps_repository_paths_and_adds_the_licence_and_redirect(self) -> None:
        fake_repo(self.repo, self.files)
        pw.write_package(self.repo, self.out, pw.verified_files(self.repo))
        for rel, data in self.files.items():
            self.assertEqual((self.out / rel).read_bytes(), data, rel)
        self.assertTrue((self.out / pw.MANIFEST).is_file())
        for path in pw.EXTRAS:
            self.assertEqual((self.out / path).read_bytes(), (self.repo / path).read_bytes(), path)
        root = (self.out / "index.html").read_text()
        self.assertEqual(root.replace(f"\n  {pw.BASE}", ""), self.files[pw.ENTRY].decode(), "the root page is the scene plus one <base>")
        for rel in pw.MAP:
            self.assertTrue((self.out / rel).is_file(), rel)
        self.assertIn("Cache-Control: public, max-age=0, must-revalidate", (self.out / "_headers").read_text())
        pw.write_package(self.repo, self.out, pw.verified_files(self.repo))   # its own folder may be replaced

    def test_large_models_split_losslessly_below_the_host_limit(self) -> None:
        rel = "shared/geometry/tree.glb"
        data = b"glTF" + bytes(range(96))
        fake_repo(self.repo, {**self.files, rel: data})
        with mock.patch.object(pw, "MAX_ASSET_BYTES", 32), mock.patch.object(pw, "ASSET_PART_BYTES", 16):
            pw.write_package(self.repo, self.out, pw.verified_files(self.repo))
        wire = (self.out / rel).read_bytes()
        self.assertTrue(wire.startswith(pw.ASSET_PARTS_MAGIC))
        descriptor = json.loads(wire[len(pw.ASSET_PARTS_MAGIC):])
        parts = [(self.out / p["path"]).read_bytes() for p in descriptor["parts"]]
        self.assertTrue(all(len(part) <= 32 for part in parts))
        self.assertEqual(b"".join(parts), data)
        self.assertEqual(descriptor["byteLength"], len(data))
        self.assertEqual([len(part) for part in parts], [p["byteLength"] for p in descriptor["parts"]])
        self.assertEqual((self.repo / rel).read_bytes(), data, "the core GLB stays unchanged")

    def test_project1_brands_both_entry_pages_and_updates_the_scene_digest(self) -> None:
        original_art = str(pw.WEB / pw.JOURNAL_ART)
        project1_art = self.repo / pw.WEB / pw.PROJECT1_ART
        scene = (
            f'<html><head><title>Tumbler</title><link rel="preload" href="{pw.JOURNAL_ART}"></head><body>'
            '<span>Field journal / Tumbler</span><h2 id="loading-title">Tumbler</h2>'
            f'<img src="{pw.JOURNAL_ART}"></body></html>'
        ).encode()
        fake_repo(self.repo, {**self.files, pw.ENTRY: scene, original_art: b"original art"})
        project1_art.write_bytes(b"Project1 art")
        files = pw.verified_files(self.repo)
        pw.write_package(self.repo, self.out, files, project1=True)

        branded = (self.out / pw.ENTRY).read_text()
        self.assertIn('Field journal / Neko Valley', branded)
        self.assertIn('<h2 id="loading-title">Neko Valley</h2>', branded)
        self.assertIn('<title>Tumbler</title>', branded)
        self.assertEqual(branded.count(pw.PROJECT1_ART), 2)
        self.assertEqual((self.out / pw.WEB / pw.PROJECT1_ART).read_bytes(), b"Project1 art")
        self.assertFalse((self.out / original_art).exists())
        self.assertEqual((self.out / "index.html").read_text(), pw.root_page(branded))
        self.assertEqual((self.repo / pw.ENTRY).read_bytes(), scene)
        pw.verified_files(self.out)

        pw.write_package(self.repo, self.out, files)
        self.assertEqual((self.out / original_art).read_bytes(), b"original art")
        self.assertFalse((self.out / pw.WEB / pw.PROJECT1_ART).exists())

    def test_any_large_file_splits_with_parts_named_after_its_extension(self) -> None:
        # The grown world's 8 m ground and its forest outgrew the host's cap too (2026-11-07).
        rel = "client/web/data/farfield.f32"
        data = bytes(range(80))
        fake_repo(self.repo, {**self.files, rel: data})
        with mock.patch.object(pw, "MAX_ASSET_BYTES", 32), mock.patch.object(pw, "ASSET_PART_BYTES", 16):
            pw.write_package(self.repo, self.out, pw.verified_files(self.repo))
        descriptor = json.loads((self.out / rel).read_bytes()[len(pw.ASSET_PARTS_MAGIC):])
        self.assertEqual([p["path"] for p in descriptor["parts"]], [f"client/web/data/farfield.part-{i:03d}.f32" for i in range(5)])
        self.assertEqual(b"".join((self.out / p["path"]).read_bytes() for p in descriptor["parts"]), data)

    def test_a_height_grid_travels_packed_and_comes_back_bit_for_bit(self) -> None:
        # asset-bytes.js, the reader the game uses, must rebuild the file from the package's own parts.
        rel, width = "client/web/data/farfield.f32", 64
        data = struct.pack(f"<{width * width}f", *(900 + 40 * math.sin(i % width / 9) - i // width * .37 for i in range(width * width)))
        fake_repo(self.repo, {**self.files, rel: data})
        with mock.patch.object(pw, "MAX_ASSET_BYTES", 4096), mock.patch.object(pw, "ASSET_PART_BYTES", 2048):
            pw.write_package(self.repo, self.out, pw.verified_files(self.repo))
        descriptor = json.loads((self.out / rel).read_bytes()[len(pw.ASSET_PARTS_MAGIC):])
        self.assertEqual(descriptor["grid"], {"width": width, "byteLength": len(data)})
        self.assertLess(descriptor["byteLength"], len(data) * .75)
        script = ("import {fetchAssetBytes} from '%s';import {readFileSync} from 'node:fs';const root=new URL('file://%s/');"
                  "const b=await fetchAssetBytes('%s',root,async u=>new Response(readFileSync(u)));process.stdout.write(new Uint8Array(b));"
                  % ((REPO / "client/web/src3d/asset-bytes.js").as_uri(), self.out.resolve(), rel))
        back = subprocess.run(["node", "--input-type=module", "-e", script], capture_output=True, check=True).stdout
        self.assertEqual(back, data)

    @unittest.skipUnless((REPO / "node_modules/.bin/esbuild").is_file(), "run npm ci to exercise release bundling")
    def test_the_release_manifest_names_the_bundles_and_keeps_world_data(self) -> None:
        game, map_script = (f"client/web/{script}" for script in pw.BUNDLE_ENTRIES.values())
        world = "shared/world/out/world.json"
        page = '<html><head><style>body {{ color: #ffffff; }}</style></head><script type="module" src="{}"></script></html>'
        files = {
            pw.ENTRY: page.format(pw.BUNDLE_ENTRIES[pw.ENTRY]).encode(),
            pw.MAP_PAGE: page.format(pw.BUNDLE_ENTRIES[pw.MAP_PAGE]).encode(),
            game: b'import { level } from "./level.js"; export const main = () => [level, import.meta.url];',
            "client/web/src3d/level.js": b"export const level = 42;",
            map_script: b"document.body.textContent = 'map';",
            world: b'{"version": 1}',
        }
        fake_repo(self.repo, files)
        (self.repo / "node_modules").symlink_to(REPO / "node_modules", target_is_directory=True)
        pw.write_package(self.repo, self.out, pw.verified_files(self.repo), bundle=True)
        manifest = json.loads((self.out / pw.MANIFEST).read_text())
        paths = {entry["path"] for entry in manifest["fetched"]}
        for entry in manifest["fetched"]:
            self.assertEqual(hashlib.sha256((self.out / entry["path"]).read_bytes()).hexdigest(), entry["sha256"])
        for path in (game, map_script, "client/web/src3d/level.js"):
            self.assertNotIn(path, paths)
            self.assertFalse((self.out / path).exists())
        for entry, folder in ((pw.ENTRY, "src3d"), (pw.MAP_PAGE, "src")):
            bundle, = (self.out / "client/web" / folder).glob("main-*.js")
            self.assertIn(bundle.relative_to(self.out).as_posix(), paths)
            self.assertIn(f'src="{folder}/{bundle.name}"', (self.out / entry).read_text())
            self.assertIn("<style>body{color:#fff}</style>", (self.out / entry).read_text())
        scene = (self.out / pw.ENTRY).read_text()
        self.assertEqual((self.out / "index.html").read_text(), pw.root_page(scene))
        self.assertEqual((self.out / world).read_bytes(), files[world])
        for path in pw.EXTRAS:
            self.assertEqual((self.out / path).read_bytes(), (self.repo / path).read_bytes(), path)
        self.assertEqual((self.repo / pw.ENTRY).read_bytes(), files[pw.ENTRY])

    def test_a_stale_file_writes_nothing(self) -> None:
        fake_repo(self.repo, self.files)
        (self.repo / "shared/activities/ride.js").write_bytes(b"changed after the manifest")
        with self.assertRaisesRegex(pw.PackageError, "ride.js: sha256"):
            pw.verified_files(self.repo)
        self.assertFalse(self.out.exists())

    def test_a_path_leaving_the_repository_is_refused(self) -> None:
        fake_repo(self.repo, self.files, [pw.ENTRY, "../outside.js"])
        with self.assertRaisesRegex(pw.PackageError, "not a plain repository-relative path"):
            pw.verified_files(self.repo)

    def test_a_folder_it_did_not_write_is_not_replaced(self) -> None:
        fake_repo(self.repo, self.files)
        self.out.mkdir()
        (self.out / "precious.txt").write_text("keep")
        with self.assertRaisesRegex(pw.PackageError, "refusing to replace"):
            pw.write_package(self.repo, self.out, pw.verified_files(self.repo))
        self.assertEqual((self.out / "precious.txt").read_text(), "keep")

    def test_a_scene_that_sets_its_own_base_is_refused(self) -> None:
        with self.assertRaisesRegex(pw.PackageError, "no <base>"):
            pw.root_page('<html><head><base href="/"></head></html>')

    def test_the_map_list_covers_every_import_and_fetch(self) -> None:
        """MAP is written out by hand; this walks what the 2D map really loads."""
        web = REPO / "client/web"
        needed, todo = set(), ["src/main.js"]
        page = (web / "index.html").read_text()
        needed.update(re.findall(r'src="([^"]+)"', page))
        while todo:
            module = todo.pop()
            needed.add(module)
            text = (web / module).read_text()
            for spec in re.findall(r'from\s+"(\.[^"]+)"', text):
                rel = (pathlib.PurePosixPath(module).parent / spec).as_posix().replace("/./", "/").removeprefix("./")
                if rel not in needed:
                    todo.append(rel)
        fetched = re.findall(r'fetch(?:Json|Image)\("([^"]+)"', (web / "src/main.js").read_text())
        self.assertGreater(len(fetched), 5, "the fetch walk found nothing; its pattern is stale")
        for rel in fetched:
            needed.add(rel)
        packaged = set(pw.MAP) | set(pw.verified_files(REPO))
        for rel in sorted(needed):
            # Resolved as a browser does: a "../" past the site root stays at the root.
            path = posixpath.normpath(f"client/web/{rel}")
            while path.startswith("../"):
                path = path[3:]
            self.assertIn(path, packaged, f"the 2D map loads {rel} but the package does not ship {path}")

    def test_the_committed_manifest_verifies(self) -> None:
        files = pw.verified_files(REPO)
        self.assertIn(pw.ENTRY, files)


if __name__ == "__main__":
    unittest.main()
