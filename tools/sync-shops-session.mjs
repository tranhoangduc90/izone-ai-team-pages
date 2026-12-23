// Keep relative URLs for both self-contained teacher entries.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const mode=process.argv[2]??'--check';
if(!['--write','--check'].includes(mode)||process.argv.length>3)throw Error('Expected --check or --write');
const read=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n');
const source=read(new URL('../shared/teacher-single-sign-on.js',import.meta.url));
if(!source.includes("id:'shops',prefix:'/shops-writing-api/api'"))throw Error('Missing native Shops adapter');
const version=createHash('sha256').update(source).digest('hex').slice(0,16);
const pages=[
 ['shops-writing','writing-handouts/shops-review/connected-teacher.html','../../'],
 ['sw-task2-writing','teacher.html','./']
];
const plans=pages.map(([product,entry,prefix])=>{
 const root=new URL('../'+product+'/',import.meta.url);
 const file=new URL(entry,root);
 const script=new URL('shared/teacher-single-sign-on.js',root);
 const html=read(file);
 const tags=html.match(/<script\b[^>]*teacher-single-sign-on\.js[^>]*>/g)??[];
 if(tags.length!==1||!tags[0].includes('data-izone-teacher-product="shops"')||
    !tags[0].includes('src="'+prefix+'shared/teacher-single-sign-on.js?v=')||
    !/\?v=[\w.-]+&startup=/.test(tags[0]))throw Error('Review login entry '+product);
 const next=html.replace(tags[0],tags[0].replace(/\?v=[\w.-]+&startup=/,'?v='+version+'&startup='));
 return {file,script,product,html,next,current:read(script)};
});
for(const {file,script,product,html,next,current} of plans){
 if(mode==='--write'){
  if(current!==source)writeFileSync(script,source);
  if(html!==next)writeFileSync(file,next);
 }
 if(read(script)!==source||read(file)!==next)throw Error('Stale teacher entry '+product);
 console.log(product,version);
}
