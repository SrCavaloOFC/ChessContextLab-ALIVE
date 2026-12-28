"""Independent legality check of authored semantic motif witnesses; not part of the app."""
import json
from pathlib import Path
import chess

cases=json.loads((Path(__file__).resolve().parent.parent/'tests/mind-patterns.json').read_text())
plies=0
for case in cases:
    board=chess.Board(case['fen'])
    assert board.is_valid(),case['concept']
    for text in case['moves']:
        move=chess.Move.from_uci(text)
        assert move in board.legal_moves,(case['concept'],text)
        board.push(move)
        assert board.is_valid(),case['concept']
        plies+=1
print(f'Independent motif oracle: {len(cases)} positions, {plies} legal plies passed.')
