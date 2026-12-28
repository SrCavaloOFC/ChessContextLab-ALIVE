"""Build the bundled offline opening-name index from pinned CC0 source data.
Python is a development/oracle dependency, not an application runtime dependency.
"""
import argparse,csv,hashlib,io,json,re,urllib.request
from pathlib import Path
import chess,chess.pgn

COMMIT='48a8c0e733facfdc9a3723fe882e51ec28014074'
ROOT=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser()
parser.add_argument('--fetch',action='store_true')
parser.add_argument('--commit',default=COMMIT)
args=parser.parse_args()
assert re.fullmatch(r'[a-f0-9]{40}',args.commit),'Use an immutable full commit hash'
folder=ROOT/'data/chess-openings'
folder.mkdir(parents=True,exist_ok=True)
files={}
for name in ['a.tsv','b.tsv','c.tsv','d.tsv','e.tsv','COPYING.txt']:
    path=folder/name
    url=f'https://raw.githubusercontent.com/lichess-org/chess-openings/{args.commit}/{name}'
    if args.fetch:
        data=urllib.request.urlopen(url,timeout=60).read()
        path.write_bytes(data)
    data=path.read_bytes()
    files[name]={'url':url,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
positions={}
rows=0
for name in ['a.tsv','b.tsv','c.tsv','d.tsv','e.tsv']:
    with (folder/name).open(encoding='utf-8',newline='') as stream:
        for row in csv.DictReader(stream,delimiter='\t'):
            game=chess.pgn.read_game(io.StringIO(row['pgn']))
            assert game and not game.errors,(name,row)
            board=game.end().board()
            assert board.is_valid(),row
            epd=' '.join(board.fen(en_passant='legal').split()[:4])
            entry=[epd,row['eco'],row['name']]
            previous=positions.get(epd)
            if previous is None or len(entry[2])>len(previous[2]):
                positions[epd]=entry
            rows+=1
book={'source':'https://github.com/lichess-org/chess-openings','commit':args.commit,'license':'CC0-1.0','source_rows':rows,'positions':[positions[key] for key in sorted(positions)]}
(folder/'book.json').write_text(json.dumps(book,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
(folder/'source.json').write_text(json.dumps({'source':book['source'],'commit':args.commit,'license':'CC0-1.0','files':files},indent=2)+'\n')
license_folder=ROOT/'src-alive/resources/third-party/chess-openings'
license_folder.mkdir(parents=True,exist_ok=True)
(license_folder/'COPYING.txt').write_bytes((folder/'COPYING.txt').read_bytes())
print(json.dumps({'status':'passed','rows':rows,'namedPositions':len(positions),'bytes':(folder/'book.json').stat().st_size,'commit':args.commit}))
