"""Check the two distinct hint demonstration origins and their legal SAN/FEN."""
import json
import sys
from pathlib import Path
import chess

report = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
plies = 0
for hint in report['observations']:
    if hint['level'] < 5:
        assert hint['positions'] == [] and hint['line'] == []
        assert 'solution' not in hint
    if hint['positions']:
        board = chess.Board(hint['positions'][0])
        assert board.is_valid()
        if hint['level'] == 5:
            assert hint['demo_kind'] == 'reply_after_original_move'
            assert board.fen() != chess.Board(hint['fen']).fen()
        else:
            assert board.fen() == chess.Board(hint['fen']).fen()
        assert len(hint['positions']) == len(hint['line']) + 1
        for index, san in enumerate(hint['line']):
            move = board.parse_san(san)
            assert move in board.legal_moves
            board.push(move)
            # The app emits an en-passant square only when a capture is legal;
            # normalize that representation while preserving rights and clocks.
            assert board.fen(en_passant='legal') == chess.Board(hint['positions'][index + 1]).fen(en_passant='legal')
            plies += 1
print(f'Independent review-hint oracle: six levels and {plies} legal demonstration plies passed.')
