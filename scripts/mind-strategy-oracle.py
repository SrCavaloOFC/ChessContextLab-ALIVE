"""Independent python-chess proof checks for authored strategic descriptions."""
import json
import sys
import chess
from pathlib import Path

report = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
values = {chess.PAWN: 100, chess.KNIGHT: 320, chess.BISHOP: 330,
          chess.ROOK: 500, chess.QUEEN: 900, chess.KING: 0}

def material(board, side):
    return sum(values[p.piece_type] * (1 if p.color == side else -1)
               for p in board.piece_map().values())

def mates(board):
    result = []
    for move in list(board.legal_moves):
        board.push(move)
        if board.is_checkmate():
            result.append(move.uci())
        board.pop()
    return sorted(result)

plies = 0
for item in report['observations']:
    case, fact = item['case'], item['fact']
    board = chess.Board(case['fen'])
    assert board.is_valid(), case['id']
    move = chess.Move.from_uci(case['move'])
    assert move in board.legal_moves
    side = board.turn
    after = board.copy()
    after.push(move)
    assert after.fen(en_passant='fen') == item['after_fen'], case['id']
    plies += 1
    concept = case['concept']
    if concept == 'weak_square':
        square = move.to_square
        enemy_pawns = list(after.pieces(chess.PAWN, not side))
        challenge = any(abs(chess.square_file(p) - chess.square_file(square)) == 1
                        and (chess.square_rank(p) > chess.square_rank(square) if side
                             else chess.square_rank(p) < chess.square_rank(square))
                        for p in enemy_pawns)
        expected = bool(enemy_pawns) and not challenge
        assert expected == bool(fact), case['id']
        if fact:
            assert fact['proof']['permanent'] is False
    elif concept == 'prophylaxis':
        alternate = board.copy()
        alternate.turn = not side
        assert alternate.is_valid()
        before_mates, after_mates = mates(alternate), mates(after)
        assert bool(before_mates and not after_mates) == bool(fact), case['id']
        if fact:
            proof = fact['proof']
            assert chess.Board(proof['counterfactual_fen']).fen() == alternate.fen()
            assert sorted(proof['mate_moves_before']) == before_mates
            assert proof['mate_moves_after'] == after_mates
            assert proof['pass_is_legal_move'] is False
            assert proof['player_intention_inferred'] is False
    if fact and fact['proof']['type'] == 'legal_variation':
        proof, witness = fact['proof'], board.copy()
        before_material = material(witness, side)
        before_pieces = sum(p.piece_type not in (chess.PAWN, chess.KING)
                            for p in witness.piece_map().values())
        for text in proof['moves']:
            movement = chess.Move.from_uci(text)
            assert movement in witness.legal_moves
            witness.push(movement)
            plies += 1
        assert proof['forced'] is False
        if concept == 'favorable_trade':
            assert material(witness, side) - before_material == proof['local_material_gain_cp'] > 0
        elif concept == 'simplification':
            remaining = sum(p.piece_type not in (chess.PAWN, chess.KING)
                            for p in witness.piece_map().values())
            assert before_pieces - remaining == proof['non_pawn_pieces_removed'] == 2
    assert (fact is None) == case.get('absent', False), case['id']

print(f'Independent strategic oracle: {len(report["observations"])} positions, '
      f'{plies} legal plies, material/structure and exhaustive immediate-mate checks passed.')
