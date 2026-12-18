"""Independent test oracle. Requires python-chess and the downloaded Syzygy files."""
import json
import random
import sys

import chess
import chess.syzygy

randomizer = random.Random(5102026)
materials = ["KQvK", "KRvK", "KPvK", "KQvKR", "KQvKQ", "KRvKR", "KBNvK",
             "KBBvK", "KQQvK", "KQQQvK", "KQQQQvK", "KQQQQQvK", "KBBvKN"]
cases = []


def random_board(material, turn):
    pieces = material.replace("v", "")
    white = len(material.split("v")[0])
    board = chess.Board.empty()
    board.turn = turn
    for i, (piece, square) in enumerate(zip(pieces, randomizer.sample(range(64), len(pieces)))):
        board.set_piece_at(square, chess.Piece.from_symbol(piece if i < white else piece.lower()))
    return board


with chess.syzygy.open_tablebase(sys.argv[1]) as tables:
    for material in materials:
        for turn in (chess.WHITE, chess.BLACK):
            found = 0
            for _ in range(1000):
                board = random_board(material, turn)
                if not board.is_valid() or board.is_game_over():
                    continue
                try:
                    wdl = tables.probe_wdl(board)
                    dtz = tables.probe_dtz(board)
                except KeyError:
                    continue
                cases.append(dict(material=material, fen=board.fen(), wdl=wdl, dtz=dtz))
                found += 1
                if found == 3:
                    break
            if found != 3:
                raise RuntimeError(f"Missing oracle cases for {material}, turn={turn}")
    for desired in (1, -1):
        for _ in range(30000):
            board = random_board("KBBvKN", desired > 0)
            if not board.is_valid() or board.is_game_over():
                continue
            if tables.get_wdl(board) == desired:
                cases.append(dict(material="KBBvKN", fen=board.fen(), wdl=desired, dtz=tables.probe_dtz(board)))
                break
        else:
            raise RuntimeError(f"Missing 50-move-rule oracle case WDL {desired}")
print(json.dumps(cases))
