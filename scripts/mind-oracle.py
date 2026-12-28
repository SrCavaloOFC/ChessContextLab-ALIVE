"""Independent python-chess legality oracle. Python is test-only, never bundled with MIND."""
import json,sys,io
import chess
import chess.pgn
data=json.load(open(sys.argv[1],encoding='utf-8'))
positions=variations=0
for e in data['review']['entries']:
    b=chess.Board(e['fen_before']);m=b.parse_uci(e['uci'])
    assert b.san(m)==e['san']
    b.push(m);assert b.fen()==e['fen_after'];positions+=1
    for field,fen in [('before',e['fen_before']),('after',e['fen_after'])]:
        ev=e[field]
        for line in ev['lines']:
            q=chess.Board(fen)
            for u,san in zip(line['moves'],line['san']):
                m=q.parse_uci(u);assert q.san(m)==san;q.push(m)
            variations+=1
    for snap,fen in [('position_before',e['fen_before']),('position_after',e['fen_after'])]:
        q=chess.Board(fen)
        assert set(e[snap]['legal'])=={m.uci() for m in q.legal_moves}
        for c in e[snap]['captures']:
            m=q.parse_uci(c['uci']);assert q.is_capture(m)
        for sq,pc in e[snap]['pieces'].items():
            assert q.piece_at(chess.parse_square(sq)).symbol()==pc['piece']
    for t in e['threats']:
        q=chess.Board(e['fen_after']);q.push(q.parse_uci(t['uci']))
        if t['kind']=='mate': assert q.is_checkmate()
print(f'Independent oracle: {positions} positions and {variations} legal PVs passed.')
