// Only supplied after current course membership is verified.
export function tabCopy(scope,storage){
 const key='writing-timer/'+scope;
 function read(){
  const value=JSON.parse(storage.getItem(key));
  if(value&&typeof value.essay==='string'&&typeof value.outline==='string')return value;
  return null;
 }
 function remember(essay,outline){
  storage.setItem(key,JSON.stringify({essay,outline}));
 }
 return {read,remember,clear:()=>storage.removeItem(key)};
}
