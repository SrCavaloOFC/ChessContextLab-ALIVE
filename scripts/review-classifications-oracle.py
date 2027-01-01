"""Independent python-chess verification of engine-produced five-ply certificates.
No imports from the Rust detector; reconstructs legal boards and recomputes mates.
"""
import json
from pathlib import Path
import chess

ROOT=Path(__file__).resolve().parent.parent
report=json.loads((ROOT/'reports/review-classifications.json').read_text(encoding='utf-8'))
nodes=0
def force(board,attacker,left):
    global nodes
    nodes+=1
    if nodes>5000000: raise AssertionError('Independent oracle budget exhausted')
    if board.is_checkmate(): return board.turn!=attacker
    if not left or board.is_game_over(claim_draw=True): return False
    moves=sorted(board.legal_moves,key=lambda m:(not board.gives_check(m),not board.is_capture(m),m.uci()))
    for move in moves:
        board.push(move);win=force(board,attacker,left-1);board.pop()
        if board.turn==attacker and win:return True
        if board.turn!=attacker and not win:return False
    return board.turn!=attacker

def fen_key(board):return board.fen(en_passant='legal').split()[:4]
def certificate(board,tree,attacker,left):
    assert fen_key(board)==tree['fen'].split()[:4]
    if tree.get('terminal')=='mate':
        assert board.is_checkmate() and board.turn!=attacker
        return
    assert left>0 and not board.is_game_over(claim_draw=True)
    legal={m.uci() for m in board.legal_moves}
    assert len(legal)==tree['legal_count']
    if board.turn!=attacker:
        branches=tree['branches'];assert {b['move'] for b in branches}==legal
        assert len(branches)==len(legal)
        for branch in branches:
            move=chess.Move.from_uci(branch['move']);assert board.san(move)==branch['san']
            board.push(move);certificate(board,branch['next'],attacker,left-1);board.pop()
    else:
        assert tree['move'] in legal
        winning=[]
        for uci in legal:
            board.push_uci(uci);win=force(board,attacker,left-1);board.pop()
            if win:winning.append(uci)
        assert set(winning)==set(tree['winning_moves'])
        move=chess.Move.from_uci(tree['move']);assert board.san(move)==tree['san']
        board.push(move);certificate(board,tree['next'],attacker,left-1);board.pop()

positive=negative=0
for observation in report['observations']:
    f=observation['fixture'];e=observation['entry'];b=chess.Board(f['fen'])
    assert b.is_valid();move=chess.Move.from_uci(f['move']);assert move in b.legal_moves
    if not f['super']:
        assert e['visual']['primary_key']!='super_brilliant'
        if f.get('refutation'):
            b.push(move);reply=chess.Move.from_uci(f['refutation']);assert reply in b.legal_moves and b.is_capture(reply) and reply.to_square==move.to_square
            b.push(reply);assert not b.pieces(chess.QUEEN,b.turn)
            assert not force(b,b.turn,3),'Refuted offer must not be rescued by a short mate'
        negative+=1;continue
    positive+=1;proof=e['visual']['distinction']['proof'];attacker=b.turn
    alternatives=set(m.uci() for m in b.legal_moves)-{move.uci()}
    assert {a['move'] for a in proof['root_alternatives']}==alternatives
    for uci in alternatives:
        b.push_uci(uci);assert not force(b,attacker,4),(f['id'],uci);b.pop()
    baseline=sum(len(b.pieces(role,attacker))*value-len(b.pieces(role,not attacker))*value for role,value in [(1,100),(2,320),(3,330),(4,500),(5,900)])
    b.push(move);assert b.is_check();assert force(b,attacker,4)
    assert not force(b,attacker,2),'A short brilliant is not Super'
    certificate(b,proof['tree'],attacker,4)
    for acceptance in proof['acceptances']:
        reply=chess.Move.from_uci(acceptance['reply']);assert b.is_capture(reply) and reply.to_square==move.to_square
        b.push(reply)
        material=sum(len(b.pieces(role,attacker))*value-len(b.pieces(role,not attacker))*value for role,value in [(1,100),(2,320),(3,330),(4,500),(5,900)])
        assert baseline-material>=200
        b.pop()
    for line in proof['lines']:
        p=chess.Board(f['fen']);assert len(line['positions'])==len(line['moves'])+1
        for i,uci in enumerate(line['moves']):
            assert fen_key(p)==line['positions'][i].split()[:4]
            m=chess.Move.from_uci(uci);assert m in p.legal_moves;assert p.san(m)==line['san'][i];p.push(m)
        assert p.is_checkmate() and p.turn!=attacker
    print('OK independent legal defences, precision, refusal and root alternatives:',f['id'])
assert positive>=2 and negative>=3
print('OK independent oracle:',positive,'positive,',negative,'negative;',nodes,'nodes')
