"""Independent legal-tree verification using python-chess, not the app detectors."""
import json,sys,chess
from pathlib import Path
root=Path(__file__).resolve().parent.parent
cases=json.loads((root/'tests/mind-special.json').read_text())
def mate_one(board):
    for move in list(board.legal_moves):
        board.push(move);mate=board.is_checkmate();board.pop()
        if mate:return move.uci()
    return None
for case in cases:
    board=chess.Board(case['fen']);move=chess.Move.from_uci(case['uci'])
    assert board.is_valid() and move in board.legal_moves
    if case['badge']=='brilliant':
        assert mate_one(board) is None
        board.push(move);replies=list(board.legal_moves)
        assert board.is_check() and replies
        for reply in replies:
            assert board.is_capture(reply) and reply.to_square==move.to_square
            board.push(reply);assert mate_one(board);board.pop()
    elif case['badge']=='extraordinary_defense':
        assert board.is_check() and board.legal_moves.count()>1
        for reply in list(board.legal_moves):
            board.push(reply);mate=mate_one(board);board.pop()
            assert (mate is None)==(reply==move),(case,reply,mate)
    else:
        board.push(move);board.push_uci('f8g8');assert mate_one(board) is None
print(json.dumps({'status':'passed','cases':len(cases),'oracle':'python-chess complete legal branches'}))
