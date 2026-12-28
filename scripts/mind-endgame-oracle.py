"""Check the exact claim with python-chess's independent Syzygy implementation."""
import json
from pathlib import Path
import chess,chess.syzygy
root=Path(__file__).resolve().parent.parent
report=json.loads((root/'reports/mind-endgame-integration.json').read_text())
with chess.syzygy.open_tablebase(str(root/'reports/mind-endgame-tables')) as tables:
    for item in report['cases']:
        board=chess.Board(item['fen']);assert board.is_valid();board.parse_san(item['san'])
        for evidence in item['evidence']:
            if evidence['concept']=='fortress':
                assert tables.probe_wdl(board)==0
            if evidence['concept']=='zugzwang':
                other=chess.Board(evidence['proof']['alternate_fen'])
                assert other.is_valid() and other.turn!=board.turn
                assert board.piece_map()==other.piece_map()
                assert tables.probe_wdl(board)==evidence['proof']['actual_wdl']
                assert -tables.probe_wdl(other)==evidence['proof']['pass_wdl_same_side']
                assert -tables.probe_wdl(other)>tables.probe_wdl(board)
print(f'Independent endgame oracle: {len(report["cases"])} positions and exact claims passed.')
