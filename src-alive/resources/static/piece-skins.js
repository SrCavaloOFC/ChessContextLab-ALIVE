"use strict";
// Names identify the supplied collections; they do not assert an artist or license.
const PieceSkins=(()=>{
  const sets=[['cristal','Cristal'],['tecido','Trama'],['corte-real','Corte Real'],['ametista','Ametista'],['titanio','Titânio'],['nebula','Nébula'],['perola','Pérola'],['oficina','Oficina'],['chamas','Chamas'],['sorrisos','Sorrisos'],['pixel','Pixel'],['pergaminho','Pergaminho'],['savana','Savana'],['contorno','Contorno']].map(([slug,name])=>Object.freeze({id:'skin-'+slug,name}));
  const labels=Object.freeze({lab:'Padrão · Lab',flat:'Silhueta',ink:'Marfim e azul',entalhe:'Entalhe · marfim e grafite',...Object.fromEntries(sets.map(s=>[s.id,s.name]))});
  const ids=new Set(sets.map(s=>s.id));
  const views=new WeakMap();
  function refresh(host=document){for(const details of host.querySelectorAll('.pieceLibrary'))views.get(details)?.();}
  function image(symbol,family){
    if(!ids.has(family)||!/[KQRBNPkqrbnp]/.test(symbol)||symbol.length!==1)return '';
    return '/static/piece-'+family+'-'+(symbol===symbol.toUpperCase()?'w':'b')+symbol.toLowerCase()+'.webp';
  }
  function mount(select){
    const details=document.createElement('details');details.className='pieceLibrary full';
    details.innerHTML='<summary>Ver skins das peças · '+sets.length+' novos conjuntos</summary><p>Escolha um conjunto completo. A prévia mostra as seis peças das brancas e das pretas.</p><div class="pieceSkinGrid">'+Object.entries(labels).map(([id,name])=>'<button type="button" data-skin="'+id+'" aria-pressed="'+(id===select.value)+'"><b>'+name+'</b><span class="pieceSkinRow">'+[...'KQRBNP'].map(p=>piece(p,id)).join('')+'</span><span class="pieceSkinRow">'+[...'kqrbnp'].map(p=>piece(p,id)).join('')+'</span></button>').join('')+'</div>';
    select.closest('label').after(details);
    const sync=()=>{for(const b of details.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',String(b.dataset.skin===select.value));};
    views.set(details,sync);
    details.addEventListener('click',e=>{const b=e.target.closest('button[data-skin]');if(!b||select.disabled)return;select.value=b.dataset.skin;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));sync();});
    select.addEventListener('input',sync);select.addEventListener('change',sync);
    return details;
  }
  return Object.freeze({sets:Object.freeze(sets),labels,image,mount,refresh});
})();
