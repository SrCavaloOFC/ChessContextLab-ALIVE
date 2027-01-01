"use strict";
// Names identify the supplied collections; they do not assert an artist or license.
const PieceSkins=(()=>{
  const sets=[
  {
    "id": "skin-cristal",
    "name": "Cristal"
  },
  {
    "id": "skin-tecido",
    "name": "Trama"
  },
  {
    "id": "skin-corte-real",
    "name": "Corte Real"
  },
  {
    "id": "skin-ametista",
    "name": "Ametista"
  },
  {
    "id": "skin-titanio",
    "name": "Titânio"
  },
  {
    "id": "skin-nebula",
    "name": "Nébula"
  },
  {
    "id": "skin-perola",
    "name": "Pérola"
  },
  {
    "id": "skin-oficina",
    "name": "Oficina"
  },
  {
    "id": "skin-chamas",
    "name": "Chamas"
  },
  {
    "id": "skin-sorrisos",
    "name": "Sorrisos"
  },
  {
    "id": "skin-pixel",
    "name": "Pixel"
  },
  {
    "id": "skin-pergaminho",
    "name": "Pergaminho"
  },
  {
    "id": "skin-savana",
    "name": "Savana"
  },
  {
    "id": "skin-contorno",
    "name": "Contorno"
  },
  {
    "id": "skin-imperial",
    "name": "Clássico Imperial",
    "format": "png"
  },
  {
    "id": "skin-jornal",
    "name": "Jornal",
    "format": "png"
  },
  {
    "id": "skin-ouro-fosco",
    "name": "Ouro Fosco",
    "format": "png"
  },
  {
    "id": "skin-cromo",
    "name": "Cromo",
    "format": "png"
  },
  {
    "id": "skin-diversao",
    "name": "Diversão",
    "format": "png",
    "maxDimension": 216,
    "sizes": {
      "K": [
        150,
        216
      ],
      "Q": [
        150,
        209
      ],
      "R": [
        150,
        175
      ],
      "B": [
        150,
        189
      ],
      "N": [
        150,
        191
      ],
      "P": [
        150,
        156
      ],
      "k": [
        150,
        216
      ],
      "q": [
        150,
        209
      ],
      "r": [
        150,
        175
      ],
      "b": [
        150,
        189
      ],
      "n": [
        150,
        191
      ],
      "p": [
        150,
        156
      ]
    }
  },
  {
    "id": "skin-oito-bits",
    "name": "Oito Bits",
    "format": "png"
  },
  {
    "id": "skin-neon",
    "name": "Neon",
    "format": "png"
  },
  {
    "id": "skin-grafite-suave",
    "name": "Grafite Suave",
    "format": "png"
  },
  {
    "id": "skin-torneio",
    "name": "Torneio",
    "format": "png"
  },
  {
    "id": "skin-traco-livre",
    "name": "Traço Livre",
    "formats": {
      "b": "webp",
      "k": "webp",
      "n": "webp",
      "p": "webp",
      "q": "webp",
      "r": "webp",
      "B": "webp",
      "K": "webp",
      "P": "webp",
      "Q": "webp",
      "R": "webp",
      "N": "png"
    }
  },
  {
    "id": "skin-contorno-autoral",
    "name": "Contorno Autoral",
    "format": "png"
  },
  {
    "id": "skin-comemorativa",
    "name": "Comemorativa",
    "format": "png"
  },
  {
    "id": "skin-bruxo",
    "name": "Bruxo",
    "format": "png"
  }
].map(s=>Object.freeze(s));
  const labels=Object.freeze({lab:'Padrão · Lab',flat:'Silhueta',ink:'Marfim e azul',entalhe:'Entalhe · marfim e grafite',...Object.fromEntries(sets.map(s=>[s.id,s.name]))});
  const skins=new Map(sets.map(s=>[s.id,s]));
  const views=new WeakMap();
  function refresh(host=document){for(const details of host.querySelectorAll('.pieceLibrary'))views.get(details)?.();}
  function image(symbol,family){
    if(!skins.has(family)||!/[KQRBNPkqrbnp]/.test(symbol)||symbol.length!==1)return '';
    return '/static/piece-'+family+'-'+(symbol===symbol.toUpperCase()?'w':'b')+symbol.toLowerCase()+'.'+(skins.get(family).formats?.[symbol]||skins.get(family).format||'webp');
  }
  function layout(symbol,family){
    const skin=skins.get(family),size=skin?.sizes?.[symbol]||[150,150],scale=64/(skin?.maxDimension||150),width=size[0]*scale,height=size[1]*scale;
    return {x:(64-width)/2,y:64-height,width,height};
  }
  function mount(select){
    const details=document.createElement('details');details.className='pieceLibrary full';
    details.innerHTML='<summary>Ver skins das peças · '+sets.length+' conjuntos</summary><p>Escolha um conjunto completo. A prévia mostra as seis peças das brancas e das pretas.</p><div class="pieceSkinGrid">'+Object.entries(labels).map(([id,name])=>'<button type="button" data-skin="'+id+'" aria-pressed="'+(id===select.value)+'"><b>'+name+'</b><span class="pieceSkinRow">'+[...'KQRBNP'].map(p=>piece(p,id)).join('')+'</span><span class="pieceSkinRow">'+[...'kqrbnp'].map(p=>piece(p,id)).join('')+'</span></button>').join('')+'</div>';
    select.closest('label').after(details);
    const sync=()=>{for(const b of details.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',String(b.dataset.skin===select.value));};
    views.set(details,sync);
    details.addEventListener('click',e=>{const b=e.target.closest('button[data-skin]');if(!b||select.disabled)return;select.value=b.dataset.skin;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));sync();});
    select.addEventListener('input',sync);select.addEventListener('change',sync);
    return details;
  }
  return Object.freeze({sets:Object.freeze(sets),labels,image,layout,mount,refresh});
})();
