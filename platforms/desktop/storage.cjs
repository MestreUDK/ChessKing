'use strict';
const fs=require('node:fs'),path=require('node:path');
// The installer creates this marker in the program directory, not in the portable ZIP.
const MARKER='chessking-installed.flag';
function resolveStorage(root,{localAppData,smoke=false}={}){
 const installed=fs.existsSync(path.join(root,MARKER));
 if(installed&&!localAppData)throw Error('LOCALAPPDATA indisponível. Não é seguro escolher outro armazenamento.');
 const persistent=installed?path.join(localAppData,'ChessKing','data'):path.join(root,'data');
 const data=smoke?path.join(root,'desktop-smoke-data'):persistent;
 return Object.freeze({installed,persistent,data,profile:path.join(data,'desktop-profile')});
}
module.exports={MARKER,resolveStorage};
