'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {MARKER,resolveStorage}=require('../../platforms/desktop/storage.cjs');
const root=path.resolve(__dirname,'../..');
test('edição portátil mantém o armazenamento histórico e não depende de LOCALAPPDATA',t=>{
 const program=fs.mkdtempSync(path.join(os.tmpdir(),'ck-portable-'));t.after(()=>fs.rmSync(program,{recursive:true,force:true}));
 const s=resolveStorage(program);
 assert.equal(s.installed,false);assert.equal(s.data,path.join(program,'data'));assert.equal(s.profile,path.join(program,'data','desktop-profile'));
 assert.equal(fs.existsSync(s.data),false);
 const smoke=resolveStorage(program,{smoke:true});assert.equal(smoke.data,path.join(program,'desktop-smoke-data'));assert.equal(smoke.persistent,s.data);
});
test('instalação identifica armazenamento persistente externo e independente da pasta dos binários',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ck-installed-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const a=path.join(tmp,'old-program'),b=path.join(tmp,'new-program'),localAppData=path.join(tmp,'user');
 for(const dir of [a,b]){fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,MARKER),'installed');}
 const old=resolveStorage(a,{localAppData}),next=resolveStorage(b,{localAppData});
 assert.equal(old.installed,true);assert.equal(old.data,path.join(localAppData,'ChessKing','data'));assert.equal(next.data,old.data);
 fs.mkdirSync(old.data,{recursive:true});fs.writeFileSync(path.join(old.data,'db-test'),'torneio');
 fs.rmSync(a,{recursive:true,force:true});assert.equal(fs.readFileSync(path.join(next.data,'db-test'),'utf8'),'torneio');
 assert.throws(()=>resolveStorage(b),/LOCALAPPDATA/);
 const smoke=resolveStorage(b,{localAppData,smoke:true});assert.equal(smoke.data,path.join(b,'desktop-smoke-data'));assert.equal(smoke.persistent,next.data);
});
test('instalador mantém AppId, escopo por usuário, separação de dados e atalhos',()=>{
 const iss=fs.readFileSync(path.join(root,'platforms/windows/ChessKing.iss'),'utf8');
 assert.match(iss,/AppId=\{\{7E6EABC0-29A7-4C71-9674-7C8DD4B93F02\}/);
 assert.match(iss,/PrivilegesRequired=lowest/);assert.match(iss,/DefaultDirName=\{localappdata\}\\Programs\\ChessKing/);
 assert.match(iss,/Excludes: "ChessKing-Host\.exe,data\\\*,desktop-smoke-\*"/);
 assert.match(iss,/Source: "chessking-installed\.flag"/);assert.match(iss,/\{autoprograms\}\\ChessKing/);assert.match(iss,/\{autodesktop\}\\ChessKing/);
 assert.doesNotMatch(iss,/^\[(UninstallDelete|InstallDelete)\]/mi);assert.doesNotMatch(iss,/CloseApplications=force/i);
 const ico=fs.readFileSync(path.join(root,'platforms/windows/chessking.ico'));assert.equal(ico.readUInt16LE(0),0);assert.equal(ico.readUInt16LE(2),1);
 assert(ico.readUInt16LE(4)>=6);
 for(let i=0;i<ico.readUInt16LE(4);i++){const off=6+i*16,size=ico.readUInt32LE(off+8),start=ico.readUInt32LE(off+12);assert(start+size<=ico.length);}
});
test('workflow mantém os artifacts separados e permite apenas release explícita, após validação',()=>{
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/build-windows.yml'),'utf8');
 assert.match(workflow,/preparar_release:[\s\S]*?default: false/);
 assert.match(workflow,/name: ChessKing-v\$\{\{ steps\.chessking_version\.outputs\.version \}\}-Setup-x64/);
 assert.match(workflow,/if: github\.event_name == 'workflow_dispatch' && inputs\.preparar_release/);
 assert.match(workflow,/needs: windows-x64/);assert.match(workflow,/gh release create "\$tag" --draft --target "\$GITHUB_SHA"/);
 assert.match(workflow,/sha256sum -c SHA256SUMS\.txt/);
 assert.match(workflow,/gh release view "\$tag"/);assert.doesNotMatch(workflow,/--clobber/);
 const setup=fs.readFileSync(path.join(root,'scripts/build-installer.ps1'),'utf8');
 assert.match(setup,/RUNNER_ENVIRONMENT -eq 'github-hosted'/);
 assert.match(setup,/Check-Data/);assert.match(setup,/Banco SQLite não foi preservado/);
});
