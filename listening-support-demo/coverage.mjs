// TimeRanges from the native player exclude seeks. Retain only contiguous playback intervals.
export function coverage(state,duration,persist){
 let last=0;
 const intervals=()=>state.listened||[];
 const next=()=>intervals()[0]?.[0]<=.015?intervals()[0][1]:0;
 const done=()=>next()>=duration-.025;
 function add(start,end){
  if(done()||!(end>start))return;
  const result=[];
  for(const [a,b] of [...intervals(),[start,end]].sort((x,y)=>x[0]-y[0])){
   const tail=result.at(-1);
   if(tail&&a<=tail[1]+.015)tail[1]=Math.max(tail[1],b);
   else result.push([a,b]);
  }
  state.listened=result;
  if(done()||Date.now()-last>1000){last=Date.now();persist()}
 }
 return {add,next,done,percent:()=>done()?100:Math.min(99,Math.floor(intervals().reduce((v,[a,b])=>v+b-a,0)*100/duration))};
}
