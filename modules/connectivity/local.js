/* ChessKing — provedor local. Não depende de rede ou do motor. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessConnectivityLocal=api;})(globalThis,function(){
'use strict';
const KEY='chessking-v1';
function create(storage){const access=()=>storage??globalThis.ChessKingAndroidStorage??globalThis.localStorage;return Object.freeze({kind:'local',key:KEY,readRaw(){return access().getItem(KEY);},writeRaw(raw,expected){if(typeof raw!=='string')throw Error('Dados de gravação inválidos.');if(typeof access().compareAndSet==='function'){if(!access().compareAndSet(KEY,raw,expected))throw Error('Os dados locais mudaram em outra janela. Exporte seu backup e recarregue antes de continuar.');return raw;}if(access().getItem(KEY)!==expected)throw Error('Os dados locais mudaram em outra janela. Exporte seu backup e recarregue antes de continuar.');if(raw!==expected)access().setItem(KEY,raw);return raw;},matches(event){return event.key===KEY||event.key===null;}});}
return {KEY,create};
});
