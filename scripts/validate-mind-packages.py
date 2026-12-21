"""Validate delivered ZIPs independently of the Node packager; optionally extract portable."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import zipfile


def digest(stream):
    value = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        value.update(chunk)
    return value.hexdigest()


def validate(folder, extract):
    receipt = json.loads((folder / 'MIND-SHA256SUMS.json').read_text(encoding='utf-8'))
    qualification = json.loads((folder / 'MIND-QUALIFICATION.json').read_text(encoding='utf-8'))
    assert qualification['version'] == receipt['version']
    installer = next(item for item in receipt['artifacts'] if item['file'].endswith('.exe'))
    assert qualification['installerSha256'] == installer['sha256']
    results = []
    for artifact in receipt['artifacts']:
        file = folder / artifact['file']
        assert file.parent == folder and file.is_file(), 'Unexpected artifact path'
        assert file.stat().st_size == artifact['bytes'], file.name
        with file.open('rb') as stream:
            assert digest(stream) == artifact['sha256'], file.name
        if file.suffix != '.zip':
            results.append({'file': file.name, 'sha256': artifact['sha256'], 'verified': True})
            continue
        root = file.stem
        with zipfile.ZipFile(file) as archive:
            entries = archive.infolist()
            names = [entry.filename for entry in entries]
            assert len(names) == len(set(names)), 'Duplicate ZIP entries'
            for entry in entries:
                name = PurePosixPath(entry.filename)
                assert not name.is_absolute() and '..' not in name.parts, entry.filename
                assert name.parts[0] == root and '\\' not in entry.filename, entry.filename
                assert not any(':' in part for part in name.parts), entry.filename
                assert (entry.external_attr >> 16) & 0o170000 != 0o120000, 'ZIP symlink'
            assert archive.testzip() is None, 'CRC failure'
            manifest_name = root + '/MIND-MANIFEST.json'
            manifest = json.loads(archive.read(manifest_name))
            expected = {root + '/' + item['file']: item for item in manifest['files']}
            actual = {entry.filename for entry in entries if not entry.is_dir()}
            assert actual == set(expected) | {manifest_name}, 'Incomplete manifest'
            for name, item in expected.items():
                assert archive.getinfo(name).file_size == item['bytes'], name
                with archive.open(name) as stream:
                    assert digest(stream) == item['sha256'], name
            if root.endswith('-source'):
                for required in ['Cargo.lock', 'Cargo.toml', 'src-alive/tauri.conf.json',
                                 'crates/alive-core/src/mind.rs', 'LICENSE', 'MIND_DELIVERY_REPORT.md']:
                    assert root + '/' + required in expected, required
                forbidden = {'.git', '.ecc', '.tools', 'target', 'node_modules', 'dist'}
                assert not any(PurePosixPath(name).parts[1] in forbidden for name in expected)
                proof = json.loads(archive.read(root + '/reports/mind-release-evidence.json'))
                assert proof == qualification
                assert proof['version'] == receipt['version']
                assert proof['rules'] == 'mind-evidence-7'
                installer = next(item for item in receipt['artifacts'] if item['file'].endswith('.exe'))
                assert proof['installerSha256'] == installer['sha256']
                for report in proof['reports']:
                    with archive.open(root + '/reports/' + report['file']) as stream:
                        assert digest(stream) == report['sha256'], report['file']
                for source, expected_hash in proof['sourceHashes'].items():
                    with archive.open(root + '/' + source) as stream:
                        assert digest(stream) == expected_hash, source
            else:
                assert root + '/chess-context-lab-alive.exe' in expected
                assert expected[root + '/chess-context-lab-alive.exe']['sha256'] == qualification['executableSha256']
                assert root + '/resources/static/mind-coaches-atlas.png' in expected
                if extract:
                    destination = extract.resolve()
                    assert not destination.exists(), 'Extraction destination already exists'
                    destination.mkdir(parents=True)
                    for entry in entries:
                        target = destination.joinpath(*PurePosixPath(entry.filename).parts).resolve()
                        assert destination in target.parents, 'Extraction escapes destination'
                    archive.extractall(destination)
            results.append({'file': file.name, 'sha256': artifact['sha256'], 'verified': True,
                            'manifestFiles': len(expected), 'crc': 'passed'})
    return {'status': 'passed', 'version': receipt['version'], 'artifacts': results,
            'portableExtraction': str(extract) if extract else None}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dist', type=Path)
    parser.add_argument('--extract-portable', type=Path)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    result = validate(args.dist.resolve(), args.extract_portable)
    output = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    if args.report:
        args.report.write_text(output, encoding='utf-8')
    print(output)
