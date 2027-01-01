import {useVerifiedPractice} from './course-route.mjs?v=1';
// A copied private link must never silently switch to practice.
const query=new URLSearchParams(location.search);
const activity=document.body.dataset.activity;
if(activity==='lesson5'&&query.get('from')==='lesson4'){
  await import('../lesson5/start.mjs?v=20261230-from-lesson4&verifyBuild=3112c');
}else if(!useVerifiedPractice(query)){
  switch(activity){
    case 'lesson3': await import('./loader.mjs?v=20261113-save-log-v1');break;
    case 'lesson5': await import('../lesson5/start.mjs?v=20261211-writing-private-profile&ideas=20261215-ideas&picker=20261217c&verifyBuild=3112c');break;
    case 'lesson7': await import('../lesson7/start.mjs?v=20261211-writing-private-profile&ideas=20261215-ideas&picker=20261217c&lesson7=1&verifyBuild=3112c');break;
    case 'lesson11': await import('../lesson11/start.mjs?v=course1');break;
    case 'lesson13': await import('../lesson13/start.mjs?v=course1&position=8');break;
    case 'lesson15': await import('../lesson15/start.mjs?v=course1');break;
  }
}else{
  if(activity==='lesson15'&&query.get('qa225')==='1')await import('./course-direct.mjs?tenant=qa225a');
  else if(activity==='lesson13')await import('./course-direct.mjs?verify=3112b&v=20261225-course&position=8&verifyBuild=3112c');
  else await import('./course-direct.mjs?verify=3112b&v=20261225-course&verifyBuild=3112c');
}
