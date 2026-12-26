import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync(':memory:');
class Stmt { constructor(s){this.sql=s;this.args=[];} bind(...a){const s=new Stmt(this.sql);s.args=a.map(x=>x===undefined?null:typeof x==='boolean'?(x?1:0):x);return s;}
  _exec(){const st=db.prepare(this.sql); if(st.columns().length){const r=st.all(...this.args).map(x=>({...x}));return{results:r,meta:{changes:r.length}};} const r=st.run(...this.args);return{results:[],meta:{changes:Number(r.changes)}};}
  async first(){return this._exec().results[0]??null} async all(){return this._exec()} async run(){return this._exec()} }
const DB={prepare:s=>new Stmt(s),async batch(a){db.exec('BEGIN');try{const o=a.map(s=>s._exec());db.exec('COMMIT');return o}catch(e){db.exec('ROLLBACK');throw e}}};
const rf=globalThis.fetch;globalThis.TG=[];globalThis.fetch=async(u,i)=>{if(String(u).includes('api.telegram.org')){const m=String(u).split('/').pop();globalThis.TG.push(m);return new Response(m==='getMe'?'{"ok":true,"result":{"username":"shifts_test_bot"}}':'{"ok":true,"result":{}}')}return rf(u,i)};
const worker=(await import('../worker.js')).default;
http.createServer(async (req,res)=>{const chunks=[];for await(const c of req)chunks.push(c);
  const body=chunks.length?Buffer.concat(chunks):undefined;
  if(req.url==='/__sql'){db.exec(String(body));res.end('ok');return;} // только для тестов
  const r=await worker.fetch(new Request('http://localhost:'+(process.env.PORT||8787)+req.url,{method:req.method,headers:req.headers,body:req.method==='GET'?undefined:body}),{DB});
  const h={};r.headers.forEach((v,k)=>h[k]=v);res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));}).listen(Number(process.env.PORT||8787),()=>console.log('up'));
