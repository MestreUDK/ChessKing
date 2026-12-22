const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const files=d=>fs.readdirSync(path.join(dir,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.posix.join(d,e.name)):[path.posix.join(d,e.name)]);
test('manifesto mantém identidade e ícones existentes; cache inclui todos os novos recursos',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));for(const k of ['id','start_url','scope'])assert.equal(manifest[k],'./');
 const source=read('sw.js');const paths=new Set([...source.matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]));
 for(const f of [...files('core'),...files('modules'),...files('assets')])assert(paths.has(f),f);
 for(const i of manifest.icons){assert(paths.has(i.src));assert(fs.existsSync(path.join(dir,i.src)));}
 for(const f of paths)assert(fs.existsSync(path.join(dir,f)),f);
 assert(source.includes(`VERSION='${require('../package.json').version}'`));
});
test('scripts das quatro páginas carregam em ordem e expõem módulos globais',()=>{
 const expected={'index.html':['ChessEngine','ChessBackup','ChessTransfer','ChessConnectivityLocal','ChessProviders','ChessTournament'],'display.html':['ChessEngine','ChessDisplay','ChessConnectivityLocal'],'documents.html':['ChessEngine','ChessDocuments','ChessConnectivityLocal'],'statistics.html':['ChessEngine','ChessStatistics','ChessConnectivityLocal']};
 // Não executa controladores DOM neste teste: o carregamento integral é verificado separadamente no navegador.
 for(const [page,globals] of Object.entries(expected)){
  const ctx=vm.createContext({console});
  for(const [,src] of read(page).matchAll(/<script src="([^"]+)"/g)){
   if(src==='core/app.js'||src.endsWith('-page.js'))continue;
   vm.runInContext(read(src),ctx,{filename:src});
  }
  for(const name of globals)assert(ctx[name],`${page}: ${name}`);
 }
});
test('links locais da documentação apontam para arquivos existentes',()=>{
 for(const f of ['README.md',...files('docs')])for(const [,link] of read(f).matchAll(/\]\(([^)]+)\)/g)){
  if(/^(https?:|#)/.test(link))continue;
  assert(fs.existsSync(path.resolve(dir,path.dirname(f),link.split('#')[0])),`${f}: ${link}`);
 }
});
