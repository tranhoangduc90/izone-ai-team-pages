// Sample recovery v3. Use the preceding manifest for an offline handoff.
'use strict';
const scope=new URL(self.registration.scope);
const entry=new URL('index.html',scope);
const testId=scope.pathname.split('/').filter(Boolean).at(-1);
const build=new URL(self.location.href).searchParams.get('build');
const cacheName='substitute-skill:'+testId+':'+build;
const previousBuild=new URL(self.location.href).searchParams.get('previousBuild');
const previousCache='substitute-skill:'+testId+':'+previousBuild;

self.addEventListener('message',event=>{
 if(event.data?.type!=='REQUEST_SHELL_ACTIVATION'||!event.source?.url?.startsWith(scope.href))return;
 event.waitUntil((async()=>{
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
   if(windows.some(client=>client.id!==event.source.id&&client.url.startsWith(scope.href)))return;
   await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 const navigation=request.mode==='navigate';
 const ownEntry=navigation&&(url.pathname===scope.pathname||url.pathname===entry.pathname);
 // The verified manifest stores the entry without query. Keep the original
 // URL for navigation and for the controller's class and DEMO checks.
 const candidate=ownEntry?entry.href:url.href;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  if(navigation||request.cache==='reload'||url.searchParams.has('issue611Build')){
   try{return await fetch(request);}
   catch{return await cache.match(candidate)||Response.error();}
  }
  const current=await cache.match(candidate);
  if(current)return current;
  try{return await fetch(request);}
  catch{return await caches.match(candidate,{cacheName:previousCache})||Response.error();}
 })());
});
