// Local transitions for the public practice exercise. No identity or server session.
export function study(pack,state,listen){
 const ids=[0,1,2,3],maxStudy=900000,clock=Date.now;
 const audit=()=>{},invalid=()=>{throw Error('Hãy kiểm tra lại lựa chọn.')};
 const fresh=(scope)=>({scope,version:pack.version,revision:0,stage:'intro',index:0,marks:[],
  chosen:[],typed:[],tries:[0,0,0,0],plays:[0,0,0,0,0],heard:false,
  answers:['','','',''],checked:[],checks:0,seek:0});
 const score=p=>ids.filter(i=>p.checked[i]===pack.keyMini[i]).length;
 const ok=(p,j)=>p.checked[j]===pack.keyMini[j];
 const locked=(p,j)=>ok(p,j)||p.misses[j]>=3;
 const complete=p=>ids.every(j=>ok(p,j)||p.seen[j]);
 const outcome=(p,j)=>ok(p,j)?(p.misses[j]?'Đúng sau gợi ý':'Tự làm đúng'):p.seen[j]?'Đã xem giải thích':'Chưa hoàn thành';
 const correct=(p,i)=>p.chosen[i]===pack.cards[i].correct;
 const done=p=>p.stage==='ready' || p.stage==='summary';
 function current(b,state,scope){
  const p=state.listeningPre?.scope===scope ? state.listeningPre : fresh(scope);
  // Existing demo sessions retain their answers. Only a recorded error is known.
  p.misses??=ids.map(j=>p.checked[j]&&!ok(p,j)?1:0);
  p.seen??=ids.map(()=>false);
  if(p.deadline && clock()>=p.deadline && !done(p) && !complete(p)){
    p.expired=true;p.stage='summary';p.revision++;state.listeningPre=p;
    audit('expired',b,{correct:score(p),learned:ids.filter(i=>correct(p,i)).length});
  }
  return p;
 }
 function present(b,p){
  const {stage,index,revision,heard,marks,deadline,expired=false}=p,card=pack.cards[index];
  const value={variant:'parts34',revision,stage,index,marks,expired,heard,
    remainingMs:deadline?Math.max(0,deadline-clock()):maxStudy,learned:ids.filter(i=>correct(p,i)).length,score:score(p),complete:complete(p)};
  if(stage==='ready')return value;
  if(['fill','compare','meaning'].includes(stage)){
   value.audio={id:String(index),sha256:pack.files[index].sha256};
   value.typed=p.typed[index]||'';
   if(stage==='fill')Object.assign(value,{prompt:card.prompt,wordCount:card.phrase.split(' ').length});
   if(stage==='compare')Object.assign(value,{prompt:card.prompt,phrase:card.phrase,translation:card.translation,note:card.note});
   if(stage==='meaning')Object.assign(value,{question:card.question,choices:card.choices,chosen:p.chosen[index],
      correct:correct(p,index),hint:card.hints[p.chosen[index]]});
  }
  if(stage==='review'||stage==='summary')value.cards=pack.cards.map(({phrase,translation,note},i)=>({
    phrase,translation,note,outcome:outcome(p,[3,1,0,2][i]),learned:correct(p,i),applied:p.checked.length?pack.keyMini[[3,1,0,2][i]]===p.checked[[3,1,0,2][i]]:null}));
  if(stage==='mini')Object.assign(value,{group:pack.miniGroup,checks:p.checks,answers:p.answers,checked:p.checked,seek:p.seek,
   audio:{id:'cycling',sha256:pack.files.cycling.sha256},edges:pack.edges,
   feedback:p.checked.map((answer,i)=>{const ok=answer===pack.keyMini[i];const key=pack.keyMini[i],card=pack.cards[[2,1,3,0][i]];
    return {ok,misses:p.misses[i],seen:p.seen[i],outcome:outcome(p,i),
      phrase:card.phrase,translation:card.translation,
      answer:key+' · '+pack.miniGroup.options.find(o=>o.value===key).text,
      message:ok||locked(p,i)?pack.why[i]:pack.clue[i]};})});
  return value;
 }
 function step(input){
  const b={},p=current(b,state,pack.version),i=p.index,{action,revision}=input;
  if(action==='inspect'||revision!==p.revision)return {...present(b,p),...(action!=='inspect'?{resynced:true}:{})};
  const from=p.stage;
  if(action==='start'&&from==='intro'){
    p.deadline=clock()+maxStudy;p.stage='fill';
  }else if(action==='heard'&&['fill','compare','meaning','mini'].includes(from)){
    p.heard=true;p.plays[from==='mini'?4:i]++;
  }else if(action==='draft'&&from==='fill'&&typeof input.text==='string'){
    p.typed[i]=input.text;
  }else if(action==='compare'&&from==='fill'&&p.heard){
    p.typed[i]=input.text||'';p.stage='compare';p.heard=false;
  }else if(action==='meaning'&&from==='compare'&&p.heard){
    p.stage='meaning';
  }else if(action==='pick'&&from==='meaning'&&!correct(p,i)&&[0,1,2].includes(input.choice)){
    p.chosen[i]=input.choice;p.tries[i]++;
  }else if(action==='next'&&from==='meaning'&&correct(p,i)){
    if(i===3)p.stage='review';else{p.index++;p.stage='fill';p.heard=false;}
  }else if(action==='mini'&&from==='review'&&ids.every(j=>correct(p,j))){
    p.stage='mini';p.heard=false;
  }else if(['draft','check','ack'].includes(action)&&from==='mini'){
    const answers=input.answers;
    if(!answers||answers.length!==4||!answers.every(a=>/^[A-F]?$/.test(a)))invalid();
    p.answers=answers.map((answer,j)=>locked(p,j)?p.checked[j]:answer);
    if(input.seek!==undefined)p.seek=Math.min(input.seek,pack.edges[4]);
    if(action==='check'){
     if((!p.checks&&!listen.done())||!p.answers.every(Boolean))invalid();
     for(const j of ids){
       if(!locked(p,j)&&p.answers[j]!==p.checked[j]&&p.answers[j]!==pack.keyMini[j])p.misses[j]++;
     }
     p.checked=[...p.answers];p.checks++;
    }else if(action==='ack'){
     if(!ids.includes(input.item)||p.misses[input.item]!==3)invalid();
     p.seen[input.item]=true;
    }
  }else if(action==='summary'&&from==='mini'&&complete(p)){
    p.stage='summary';
  }else if(action==='finish'&&from==='summary'&&(p.expired||complete(p))){
    p.marks=[...new Set(input.marks||[])];p.stage='ready';
  }else if(action==='mark'&&from==='summary'){
    p.marks=[...new Set(input.marks||[])];
  }else invalid();
  p.revision++;
  state.listeningPre=p;
  if(from!==p.stage||action==='check'||action==='pick')audit('study',b,{stage:p.stage,index:p.index,
   checks:p.checks,correct:score(p),expired:!!p.expired,plays:p.plays,tries:p.tries});
  return present(b,p);
 }
 return step;
}
