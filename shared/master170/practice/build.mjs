import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const mode=process.argv[2]??'--check';
if(!['--check','--write'].includes(mode)||process.argv.length>3)throw Error('Expected --check or --write');
const files=['header','color-lab','computer-based','real-exam','shared','skin'];
const planned=[];
for(const name of files){
 const source=readFileSync(new URL(name+'.css.in',import.meta.url));
 if(!source.length||/(@import\b|url\s*\()/i.test(source.toString()))throw Error('Review empty input or relative assets in '+name);
 for(const product of ['reading-practice','listening-practice']){
  const path=product+'/term-style/'+name+'.css';
  const url=new URL('../../../'+path,import.meta.url);
  planned.push({path,url,source,old:readFileSync(url)});
 }
}
for(const {path,url,source,old} of planned){
 if(mode==='--write'&&!source.equals(old))writeFileSync(url,source);
 if(!source.equals(readFileSync(url)))throw Error('Stale Practice CSS: '+path);
 console.log(path,createHash('sha256').update(source).digest('hex'));
}
