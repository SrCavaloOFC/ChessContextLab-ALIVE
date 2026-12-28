import chess,json,sys
report=json.load(open(sys.argv[1],encoding='utf-8'))
frames=report['demonstration']['frames'];sans=report['demonstration']['line']
board=chess.Board(frames[0]);assert board.is_valid()
assert len(frames)==len(sans)+1
for san,fen in zip(sans,frames[1:]):
    board.push_san(san);assert board.is_valid();assert board.fen(en_passant='legal')==fen
print(json.dumps({'status':'passed','legal_demonstration_plies':len(sans),'oracle':'python-chess'}))
