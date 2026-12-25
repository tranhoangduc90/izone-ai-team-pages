// Regenerate the existing read-only Portal trial asset from the canonical SSO.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const mode=process.argv[2]??'--check';
if(!['--write','--check'].includes(mode)||process.argv.length>3)throw Error('Expected --check or --write');
const read=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n');
const sha=text=>createHash('sha256').update(text).digest('hex');
const root=new URL('../portal-sync/',import.meta.url);
const metadata=new URL('shared-session-source.json',root);
const entry=new URL('index.html',root);
const script=new URL('shared-session.js',root);
const current=read(script),html=read(entry),info=JSON.parse(read(metadata));
if(info.source!=='shared/teacher-single-sign-on.js')throw Error('Unexpected Portal source');
const source=read(new URL('../'+info.source,import.meta.url));
const marker=' const original=window.fetch.bind(window)';
if(source.split(marker).length!==2||source.includes('portal_sync'))throw Error('Review Portal registration');
const registration=" if(new URL(window.location.href).pathname.startsWith('/izone-ai-team-pages/portal-sync/'))products.push({id:'portal_sync',prefix:'/portal-sync-trial/api',identity:true});";
const next=source.replace(marker,registration+'\n'+marker);
const targetSha256=sha(next);
const loader=/src="\.\/shared-session\.js\?v=[\w.-]+" data-izone-teacher-product="portal_sync"/g;
if(html.match(loader)?.length!==1)throw Error('Review Portal loader');
const nextHtml=html.replace(loader,tag=>tag.replace(/\?v=[\w.-]+/,'?v='+targetSha256.slice(0,16)));
const record=JSON.stringify({...info,sourceSha256:sha(source),targetSha256},null,2)+'\n';
if(mode==='--write'){
 if(sha(current)!==info.targetSha256&&current!==next)throw Error('Review local Portal changes');
 if(current!==next)writeFileSync(script,next);
 if(html!==nextHtml)writeFileSync(entry,nextHtml);
 if(read(metadata)!==record)writeFileSync(metadata,record);
}
if(read(script)!==next||read(entry)!==nextHtml||read(metadata)!==record)throw Error('Stale Portal package');
console.log('portal-sync',targetSha256);
