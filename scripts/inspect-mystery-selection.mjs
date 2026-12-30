import fs from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {flowHarness} from './flow-harness.mjs';
const h=await flowHarness('mystery-selection-');
const db=new DatabaseSync('src-alive/resources/collections/library.sqlite3',{readOnly:true});
const definitions=[
 [2,31,'tactics','A coordenação das peças permite uma sequência forçada contra o rei.'],
 [2,11,'development','Completar o desenvolvimento pode valer mais que recolher material imediatamente.'],
 [2,23,'coordination','A segurança do rei e a ligação das torres preparam a atividade conjunta.'],
 [3,64,'advantage','Há vantagem material; consolidar e mobilizar as peças é uma opção a verificar.'],
 [4,23,'patience','Uma medida de segurança do rei pode preparar a atividade sem forçar uma combinação imediata.'],
 [3,8,'quiet','A posição pede desenvolvimento e segurança; não pressupõe um sacrifício.']
];
const themes=JSON.parse(await fs.readFile('src-alive/resources/collections/temas.json','utf8'));
const defense=themes.find(x=>x.mode==='defense');
const defenseRecord=db.prepare('select id from records where digest=?').get(defense.digest);
definitions.push([defenseRecord.id,defense.ply+1,'defense','A ameaça ao rei exige verificar respostas defensivas legais.']);
try{
 await h.api('prefs',{autoReview:false});await h.api('settings',{threads:1,hash:32,skill:20,depth:14,multipv:3,search_ms:700});
 const cases=[];
 for(const [id,ply,category,why] of definitions){
  const record=db.prepare('select * from records where id=?').get(id),moves=record.moves.split(/\s+/),before=await h.api('study',{moves:moves.slice(0,ply-1),search:true}),played=await h.api('study',{moves:moves.slice(0,ply)});
  const row={id:'mystery-'+category,category,why,digest:record.digest,start_ply:Math.max(1,ply-2),decision_ply:ply,white:before.side==='white',fen:before.fen,validation:{engine:'Stockfish 17.1',budget:{depth:14,multipv:3,search_ms:700},historical:played.history.at(-1).san,check:before.check,lines:before.lines}};
  cases.push(row);console.log(category,JSON.stringify(row.validation));
 }
 await fs.writeFile('reports/mystery-selection.json',JSON.stringify(cases,null,2)+'\n');
}finally{db.close();await h.close();}
