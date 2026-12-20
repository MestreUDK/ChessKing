/* ChessKing — construção individual compartilhada entre Local e Host. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'));
 else root.ChessTournament=factory(root.ChessEngine);
})(globalThis,function(E){
 'use strict';
 const check=(ok,msg)=>{if(!ok)throw Error(msg);};
 function settings(input){
  check(input&&typeof input==='object'&&!Array.isArray(input),'Configuração inválida.');
  const {format,mode,color}=input,name=typeof input.name==='string'?input.name.trim():'';
  check(name.length>0&&name.length<=100,'Informe o nome do torneio (até 100 caracteres).');
  check(typeof format==='string'&&Object.hasOwn(E.FORMATS,format),'Sistema de competição inválido.');
  check(['auto','manual'].includes(mode)&&['random','white','black'].includes(color),'Configuração de rodadas ou cores inválida.');
  const rounds=format==='swiss'&&mode==='manual'?input.limit:5;
  check(Number.isSafeInteger(rounds)&&rounds>=1&&rounds<=50,'Informe de 1 a 50 rodadas.');
  return {name,format,mode:format==='swiss'?mode:'auto',color,limit:rounds};
 }
 function adjust(t){if(E.fixed(t)){t.limit=E.planned(t);return;}if(t.auto&&!t.rounds.length)t.limit=E.suggest(t.players.filter(p=>p.active!==false).length);}
 function create(input,id,random=Math.random){
  const s=settings(input);
  const t={id,name:s.name,format:s.format,players:[],rounds:[],limit:s.limit,auto:s.mode==='auto',firstWhite:s.color==='random'?random()<.5:s.color==='white',byePoints:1,tie:'bh',tieModel:'fide2026',tieOrder:[...E.PRESETS.bh],k:20};
  adjust(t);return t;
 }
 const canEnroll=t=>E.fixed(t)?!t.rounds.length:(!t.rounds.length||E.roundDone(t.rounds.at(-1)))&&t.rounds.length<t.limit;
 return {settings,create,adjust,canEnroll};
});
