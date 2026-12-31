/* Live complementary admin UI — shared category, exchange and report engines. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ChessLiveComplement=api;})(globalThis,function(){
'use strict';
function registryPanel(v,ui){
 const {node,button,api,active}=ui;let rows=[],history=null;
 const head=node('h2','Cadastro permanente'),note=node('p','Cadastro privado da conta organizadora. O Elo base é utilizado para novas inscrições; consulte o histórico para ver o Elo local estimado.','muted'),editor=node('div'),list=node('div');v.replaceChildren(head,note,editor,list);
 function edit(p){if(!active())return;editor.replaceChildren();const form=node('form'),body=node('div');form.onsubmit=e=>e.preventDefault();form.append(node('h3',p?'Editar cadastro':'Novo cadastro'),body);const read=ChessManagerRegistry.mountEditor(body,p,p?.id??crypto.randomUUID());form.append(button('Salvar',async()=>{if(!active()||!form.reportValidity())return;await api.api('registry',{mode:'save',version:p?.version??null,record:read()});if(!active())return;editor.replaceChildren();await load();},'primary'),button('Cancelar',()=>editor.replaceChildren()));editor.append(form);}
 function profile(p){if(!active())return;editor.replaceChildren(node('h3',p.name),button('Fechar perfil',()=>editor.replaceChildren()));ChessManagerRegistry.mountProfile(editor,p);}
 function draw(){if(!active())return;const data=rows.map(p=>({...p,...(history?.get(p.id)||{}),version:p.version}));ChessManagerRegistry.mountList(list,data,{key:'live-registry:'+api.user().id,add:()=>edit(null),edit,profile,refresh:()=>ui.run(load),archive:p=>saveArchive(p),loadHistory:()=>loadHistory(),csv:out=>ui.run(()=>ChessDownload.save(ChessInterface.csv(out),'ChessKing-cadastro.csv','text/csv')),json:()=>ui.run(()=>ChessDownload.save(JSON.stringify({format:'ChessKing-Live-registry',version:1,records:rows.map(({version,...p})=>p)},null,2),'ChessKing-cadastro-live.json','application/json'))});}
 // All asynchronous operations are wrapped by the authenticated page's run().
 async function saveArchive(p){return ui.run(async()=>{if(!active())return;await api.api('registry',{mode:'save',version:p.version,record:ChessManagerRegistry.record(p.id,{...p,archived:!p.archived})});if(active()){editor.replaceChildren();await load();}});}
 async function load(){const result=await api.api('registry',{mode:'list'});if(!active())return;rows=result.items;history=null;note.textContent='Cadastro privado da conta organizadora. O Elo base é utilizado para novas inscrições; consulte o histórico para ver o Elo local estimado.';draw();}
 async function loadHistory(){return ui.run(async()=>{if(!active())return;const db=await ChessLiveReports.dataset(api);if(!active())return;db.registry=rows.map(({version,...p})=>p);history=ChessRegistry.summaries(db);note.textContent='Histórico consultado: '+db.events.length+' torneios individuais e '+db.teamEvents.length+' coletivos. Elo local estimado; novas inscrições continuam usando o Elo base.';editor.replaceChildren();draw();});}
 return load();
}
return {registryPanel};
});
