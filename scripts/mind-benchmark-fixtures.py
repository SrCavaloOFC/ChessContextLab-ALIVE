"""Authored synthetic games; deterministic seed, no claim about human play quality."""
import random,chess,chess.pgn,json,sys
for seed in range(100,300):
    rng=random.Random(seed);b=chess.Board();seen={b.epd():1};moves=[]
    for _ in range(220):
        choices=[]
        for m in b.legal_moves:
            q=b.copy();q.push(m)
            if q.is_game_over() or q.halfmove_clock>=98 or seen.get(q.epd(),0)>=2: continue
            choices.append(m)
        if not choices: break
        m=rng.choice(choices);b.push(m);seen[b.epd()]=seen.get(b.epd(),0)+1;moves.append(m)
    if len(moves)==220: break
else: raise RuntimeError('No complete synthetic fixture')
out={'seed':seed,'source':'Authored synthetic legal positions, deterministic python-chess generator','games':[]}
for size in (4,40,220):
    game=chess.pgn.Game();game.headers['Event']=f'MIND benchmark {size} plies';node=game
    for m in moves[:size]: node=node.add_variation(m)
    out['games'].append({'plies':size,'pgn':str(game)})
print(json.dumps(out,ensure_ascii=False))
