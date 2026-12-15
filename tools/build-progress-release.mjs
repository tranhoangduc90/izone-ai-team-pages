// Build an immutable, self-contained Progress Log package without changing other products.
import {readFile,writeFile,mkdir,readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const repo=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const files=[];
async function walk(dir){for(const entry of await readdir(path.join(repo,dir),{withFileTypes:true})){
 const name=dir+'/'+entry.name;if(entry.name==='releases'||entry.name.startsWith('.')||entry.name==='release.json')continue;
 if(entry.isDirectory())await walk(name);else if(/\.(?:js|mjs|css|html|json|svg|png|jpg|webp|woff2?|ico)$/i.test(name))files.push(name);
}}
await walk('progress-log');await walk('shared');files.sort();
const source=new Map(await Promise.all(files.map(async f=>{const bytes=await readFile(path.join(repo,f));return [f,/\.(?:js|mjs|html|css|json|svg)$/.test(f)?Buffer.from(bytes.toString().replaceAll('\r\n','\n')):bytes];})));
const entries=['index.html','thuy.html','teacher.html','teacher-thuy.html','student.html','journey.html'];

const worksheetEntries = new Set(['index.html', 'thuy.html', 'journey.html', 'teacher.html', 'teacher-thuy.html']);
const worksheetRedirect = `(() => {
  const entry = document.currentScript.dataset;
  const localPreview = ['localhost', '127.0.0.1'].includes(location.hostname)
    && !new URLSearchParams(location.search).has('release-test');
  if (localPreview || !/^[a-f0-9]{16}$/.test(entry.fallback || '')) return;
  const target = new URL('./releases/' + entry.fallback + '/progress-log/' + entry.progressShellRedirect, location.href);
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target);
})();`;
const worksheetRedirectHash = createHash('sha256').update(worksheetRedirect).digest('base64');
const generatedRedirect = /<script data-progress-shell-redirect=[^>]*>[\s\S]*?<\/script>/;
const worksheetLoader = /<script [^>]*data-progress-entry[^>]*><\/script>/;

function worksheetEntryTemplate(html) {
  if (!generatedRedirect.test(html)) return html;
  return html.replace(generatedRedirect, '')
    .replace('<script defer type="module" src="release-loader.js?bootstrap=1"', '<script type="module" src="release-loader.js?bootstrap=1"')
    .replace(/script-src 'self' 'sha256-[A-Za-z0-9+/]+={0,2}'(?=[ ;])/, "script-src 'self'")
    .replace('<script defer src="release-loader.js?bootstrap=2"', '<script src="release-loader.js?bootstrap=2"');
}

function withWorksheetRedirect(html, entry, release) {
  const stable = worksheetEntryTemplate(html);
  if (!worksheetLoader.test(stable) || !stable.includes('</title>') || !/script-src 'self'(?: https:\/\/accounts\.google\.com)?;/.test(stable)) {
    throw Error('Worksheet entry is missing its loader or script policy: ' + entry);
  }
  const script = '<script data-progress-shell-redirect="' + entry + '" data-fallback="' + release + '">'
    + worksheetRedirect + '</script>';
  // Redirect before any stylesheet or SSO script can block the first navigation.
  // Preserve the existing Google sign-in source on teacher entries.
  return stable.replace("script-src 'self'", "script-src 'self' 'sha256-" + worksheetRedirectHash + "'")
    .replace('</title>', '</title>'+script)
    .replace(worksheetLoader, tag => tag.replace('<script ', '<script defer '));
}

// The loader's fallback is generated output, excluded from the source identity.
for(const entry of entries){const f='progress-log/'+entry;if(source.has(f)){
  let html=source.get(f).toString();
  if(worksheetEntries.has(entry))html=worksheetEntryTemplate(html);
  source.set(f,Buffer.from(html.replace(/data-fallback="[a-f0-9]*"/g,'data-fallback=""')));
}}
// Include the runtime dependency graph, never old review snapshots or test datasets.
const requiredRuntime=['progress-log/release-runtime.js','progress-log/release-updater.js'];
const included=new Set(),queue=[...entries.map(entry=>'progress-log/'+entry),'progress-log/demo/index.html','progress-log/demo/thuy.html',...requiredRuntime];
while(queue.length){
 const file=queue.pop();if(included.has(file)||!source.has(file))continue;included.add(file);
 if(!/\.(?:js|mjs|html|css|json|svg)$/.test(file))continue;
 const content=source.get(file).toString(),references=[...content.matchAll(/["']([^"'\r\n]+)["']/g)].map(m=>m[1]);
 if(file.endsWith('.css'))references.push(...[...content.matchAll(/url\(\s*([^'")\s]+)\s*\)/g)].map(m=>m[1]));
 for(const spec of references){
  if(/^(?:https?:|data:|\/|#)/.test(spec)||/\s/.test(spec)||!/\.(?:js|mjs|css|html|json|svg|png|jpg|webp|woff2?|ico)(?:[?#].*)?$/i.test(spec))continue;
  const resolved=path.posix.normalize(path.posix.join(path.posix.dirname(file),spec.split(/[?#]/)[0]));
  if(source.has(resolved)&&!included.has(resolved))queue.push(resolved);
 }
}
files.splice(0,files.length,...files.filter(file=>included.has(file)));
if(!requiredRuntime.every(file=>included.has(file)))throw Error('Missing release runtime');
const version=hash(Buffer.concat([Buffer.from((await readFile(fileURLToPath(import.meta.url),'utf8')).replaceAll('\r\n','\n')),...files.flatMap(f=>[Buffer.from(f+'\0'),source.get(f)])])).slice(0,16);
const base='/izone-ai-team-pages/progress-log/releases/'+version+'/';
const output=path.join(repo,'progress-log/releases',version),assets=[];
// Only package the ordered local styles already declared by each immutable entry.
// Leave the shared sources, preview and shell redirect unchanged. Fail closed for
// unknown imports so a build never silently drops a stylesheet or font.
function entryStyles(file,ancestors=[]){
 if(ancestors.includes(file)||!included.has(file)||!file.endsWith('.css'))throw Error('Invalid style dependency '+file);
 const local=spec=>path.posix.normalize(path.posix.join(path.posix.dirname(file),spec));
 const css=source.get(file).toString().replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gu,(value,quote,spec)=>{
  if(/^(?:data:|#|https?:|\/)/u.test(spec)||spec.endsWith('.css'))return value;
  const asset=local(spec);
  if(!included.has(asset))throw Error('Missing style asset '+asset);
  return 'url("'+base+asset+'")';
 }).replace(/@import\s+url\(['"]([^'"]+\.css)['"]\)\s*;/gu,(_,spec)=>entryStyles(local(spec),[...ancestors,file]));
 if(/@(?:import|charset|namespace)\b/iu.test(css))throw Error('Unsupported style rule in '+file);
 return css+'\n';
}
const compiledStyles=new Set();
function combineEntryStyles(file){
 const sheet=/<link rel="stylesheet" href="([^"]+)">/gu;
 const html=source.get(file).toString();
 if(/<style[\s>]/iu.test(html))throw Error('Inline style order needs review '+file);
 const links=[...html.matchAll(sheet)];
 const tags=links.map(row=>row[0]);
 for(let start=0;start<links.length;){
  // The worksheet also attaches these links at runtime to preserve presentation order.
  // Keep both URLs so a second attachment can reuse the browser cache.
  // The journey and both worksheet entries share the same base and reference styles.
  // Keep their URLs reusable across navigation even though journey.css sits between them.
  const classroom=/^progress-log\/(?:journey|index|thuy)\.html$/u.test(file);
  const pathAt=i=>links[i][1].split('?')[0];
  const single=i=>classroom&&pathAt(i)==='styles.css';
  const retained=i=>(classroom&&/^(?:\.\.\/shared\/teacher-entry|reference-components)\.css$/u.test(pathAt(i)))||
    (file==='progress-log/thuy.html'&&/^(?:thuy-live\/styles|student-session-dashboard)\.css$/u.test(pathAt(i)));
  if(retained(start)){start++;continue;}
  let end=start+1;
  if(!single(start))while(end<links.length&&!retained(end)&&!single(end))end++;
  if(single(start)||end-start>1){
   const sources=links.slice(start,end).map(([,spec])=>path.posix.normalize(path.posix.join(path.posix.dirname(file),spec.split('?')[0])));
   const bytes=Buffer.from(sources.map(item=>entryStyles(item)).join('\n').trimEnd()+'\n');
   const target='progress-log/entry-'+hash(bytes).slice(0,16)+'.css';
   if(!compiledStyles.has(target)){
    if(source.has(target))throw Error('Unexpected generated style '+target);
    compiledStyles.add(target);
    source.set(target,bytes);
    files.push(target);
   }
   tags[start]='<link rel="stylesheet" href="'+path.posix.basename(target)+'">';
   tags.fill('',start+1,end);
  }
  start=end;
 }
 let index=0;
 source.set(file,Buffer.from(html.replace(sheet,()=>tags[index++]).replace(/^[ \t]+$/gm,'')));
}
for(const entry of worksheetEntries)combineEntryStyles('progress-log/'+entry);
function modulePreloads(entry){
 const appModules=new Set();
 function collectAppImports(file){
  if(appModules.has(file))return;
  appModules.add(file);
  for(const match of source.get(file).toString().matchAll(/^\s*import\s+[^;]+?from\s+['"]([^'"]+)['"]\s*;/gm)){
   const target=path.posix.normalize(path.posix.join(path.posix.dirname(file),match[1].split(/[?#]/)[0]));
   if(source.has(target))collectAppImports(target);
  }
 }
 collectAppImports(entry);
 return [...appModules].map(file=>`<link rel="modulepreload" href="${base}${file}">`).join('');
}
const preloads=modulePreloads('progress-log/app.js');
// Keep the worksheet graph inert until the learner actually asks to enter a worksheet.
const journeyPreloads=modulePreloads('progress-log/journey.js');
const nextModules=preloads.match(/<link [^>]+>/g).filter(link=>!journeyPreloads.includes(link));
const nextStyles=[...source.get('progress-log/thuy.html').toString().matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map(([,spec])=>assetURL('progress-log/thuy.html',spec.startsWith('.')?spec:'./'+spec))
  .filter(href=>href.startsWith(base))
  .map(href=>'<link rel="preload" as="style" href="'+href+'">');
const nextWorksheet='<template id="worksheetResources">'+nextModules.join('')+nextStyles.join('')+'</template>';
const teacherPreloads=modulePreloads('progress-log/teacher.js');
const openingScript=['config.js','release-runtime.js'].map(file=>source.get('progress-log/'+file).toString()).join('\n');
if(/<\/script/i.test(openingScript))throw Error('Invalid inline worksheet bootstrap');
const openingHash=createHash('sha256').update(openingScript).digest('base64');
function assetURL(file,spec){
 if(!/^\.?\.?\//.test(spec)||!/[.](?:js|mjs|css|json|svg|png|jpg|webp|woff2?|ico)(?:[?#]|$)/i.test(spec))return spec;
 const pathname=spec.split(/[?#]/)[0],resolved=path.posix.normalize(path.posix.join(path.posix.dirname(file),pathname));
 return source.has(resolved)?base+resolved:spec;
}
for(const file of files){
 let bytes=source.get(file);
 if(/\.(?:js|mjs)$/.test(file))bytes=Buffer.from(bytes.toString().replace(/(['"])(\.{1,2}\/[^'"\n]+)\1/g,(all,q,spec)=>q+assetURL(file,spec)+q));
 if(file.endsWith('.html')){
  let html=bytes.toString().replace(/<script[^>]*data-progress-entry[^>]*><\/script>/g,tag=>{
   const app=tag.match(/data-app="([^"]+)"/)[1];return '<script type="module" src="'+app+'"></script>';
  }).replace(/type="text\/progress-source"/g,'');
  html=html.replace(/\b(src|href)="([^"#]+)"/g,(all,attr,spec)=>{
   if(/^(?:https?:|data:|\/)/.test(spec))return all;
   const resolved=path.posix.normalize(path.posix.join(path.posix.dirname(file),spec.split(/[?#]/)[0]));
   return source.has(resolved)?attr+'="'+base+resolved+'"':all;
  });
  if(entries.some(entry=>file==='progress-log/'+entry)){
   const runtime=`<script src="${base}progress-log/release-runtime.js"></script>`;
   if(worksheetEntries.has(path.posix.basename(file))){
    const teacher=/teacher(?:-thuy)?\.html$/u.test(file);
    const policy=teacher?"script-src 'self' https://accounts.google.com;":"script-src 'self';";
    const external=/^[ \t]*<script\s+src="[^"]+\/progress-log\/config\.js"><\/script>\r?\n/m;
    if(!html.includes(policy)||!external.test(html))throw Error('Missing entry configuration or CSP '+file);
    // Bind the exact config and runtime as a single hashed block before loading any view modules.
    // Keep the independent shared sign-in script and its existing Google policy unchanged.
    html=html.replace(external,'')
      .replace(policy,policy.replace("'self'","'self' 'sha256-"+openingHash+"'"))
      .replace('</title>',()=>'</title><script data-release-source="'+base+'progress-log/release-runtime.js">'+openingScript+'</script>');
    const journey=file.endsWith('/journey.html');
    html=html.replace('</head>',(teacher?teacherPreloads:journey?journeyPreloads:preloads)+'</head>');
    if(journey)html=html.replace('</body>',nextWorksheet+'</body>');
   }else html=html.replace('</head>',runtime+'</head>');
   html=html.replace('</head>',`<script type="module" src="${base}progress-log/release-updater.js"></script></head>`);
  }
  bytes=Buffer.from(html);
 }
 const target=path.join(output,file);await mkdir(path.dirname(target),{recursive:true});
 try{if(!bytes.equals(await readFile(target)))throw Error('Immutable release changed: '+file);}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(target,bytes);}
 assets.push({path:base+file,sha256:hash(bytes),bytes:bytes.length});
}
for(const entry of entries){const f=path.join(repo,'progress-log',entry);let html=await readFile(f,'utf8');html=html.replace(/data-fallback="[a-f0-9]*"/g,'data-fallback="'+version+'"');await writeFile(f,worksheetEntries.has(entry)?withWorksheetRedirect(html,entry,version):html);}
await writeFile(path.join(repo,'progress-log/release.json'),JSON.stringify({version,assets},null,2)+'\n');
console.log(JSON.stringify({version,files:assets.length,bytes:assets.reduce((n,a)=>n+a.bytes,0)}));
