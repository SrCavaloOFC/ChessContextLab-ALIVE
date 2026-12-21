"""Independent ZIP/CRC/SHA validation and bounded extraction of our own release."""
import hashlib
import json
import pathlib
import stat
import sys
import uuid
import zipfile

dist = pathlib.Path(sys.argv[1]).resolve()
expected_names = {"ChessContextLab-5.2-FLOW-Setup-x64.exe", "ChessContextLab-5.2-FLOW-Windows-x64.zip", "ChessContextLab-5.2-FLOW-Source.zip"}
def digest(file):
    h = hashlib.sha256()
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""): h.update(chunk)
    return h.hexdigest()

sums = json.loads((dist / "FLOW-SHA256SUMS.json").read_text(encoding="utf-8-sig"))
assert sums["version"] == "5.2.0" and sums["productionSigned"] is False
assert {a["file"] for a in sums["artifacts"]} == expected_names
for artifact in sums["artifacts"]:
    file = dist / artifact["file"]
    assert file.stat().st_size == artifact["bytes"] and digest(file) == artifact["sha256"], file.name
qualification = json.loads((dist / "FLOW-QUALIFICATION.json").read_text(encoding="utf-8-sig"))
assert qualification["installerSha256"] == next(a["sha256"] for a in sums["artifacts"] if a["file"].endswith(".exe"))
results = []
roots = {}
for kind, name in [("portable", "ChessContextLab-5.2-FLOW-Windows-x64"), ("source", "ChessContextLab-5.2-FLOW-Source")]:
    with zipfile.ZipFile(dist / (name + ".zip")) as archive:
        infos = archive.infolist()
        assert len({i.filename for i in infos}) == len(infos), "Duplicate ZIP entry"
        for info in infos:
            member = pathlib.PurePosixPath(info.filename)
            assert not member.is_absolute() and ".." not in member.parts and member.parts[0] == name
            assert "\\" not in info.filename and ":" not in info.filename
            assert not stat.S_ISLNK(info.external_attr >> 16), "ZIP symlink"
        assert archive.testzip() is None, "ZIP CRC failure"
        manifest = json.loads(archive.read(name + "/FLOW-MANIFEST.json"))
        assert manifest["version"] == "5.2.0"
        actual = {i.filename[len(name)+1:] for i in infos if not i.is_dir()}
        declared = {i["file"] for i in manifest["files"]}
        assert len(declared) == len(manifest["files"])
        assert actual == declared | {"FLOW-MANIFEST.json"}, "Unmanifested or missing files"
        for entry in manifest["files"]:
            data = archive.read(name + "/" + entry["file"])
            assert len(data) == entry["bytes"] and hashlib.sha256(data).hexdigest() == entry["sha256"], entry["file"]
        embedded = json.loads(archive.read(name + "/FLOW-QUALIFICATION.json"))
        assert embedded == qualification
        if kind == "portable":
            assert hashlib.sha256(archive.read(name + "/chess-context-lab-alive.exe")).hexdigest() == qualification["executableSha256"]
            for file, expected in qualification["sourceHashes"].items():
                if file.startswith("src-alive/resources/static/"):
                    relative = file.removeprefix("src-alive/")
                    assert hashlib.sha256(archive.read(name + "/" + relative)).hexdigest() == expected, relative
        else:
            for file, expected in qualification["sourceHashes"].items():
                assert hashlib.sha256(archive.read(name + "/" + file)).hexdigest() == expected, file
            for entry in actual:
                assert entry.split("/")[0] not in {".tools", ".ecc", "target", "node_modules", "dist", ".git"}
            for report in qualification["reports"]:
                assert hashlib.sha256(archive.read(name + "/reports/" + report["file"])).hexdigest() == report.get("publicSha256", report["sha256"]), report["file"]
        target = dist / (".verified-flow-" + kind + "-" + uuid.uuid4().hex[:10])
        target.mkdir()
        archive.extractall(target)
        roots[kind] = str(target / name)
        results.append({"archive":name + ".zip", "files":len(actual), "crc":"passed", "manifest":"passed"})

report = {"status":"passed", "version":"5.2.0", "artifacts":sums["artifacts"], "archives":results, "extractedPortable":roots["portable"], "extractedSource":roots["source"]}
(dist / "FLOW-PACKAGE-VALIDATION.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, ensure_ascii=False))
