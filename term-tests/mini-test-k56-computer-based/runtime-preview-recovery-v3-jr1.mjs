import {OfflineRuntime as Base} from './offline-mini-browser-cloud-v1-jr1.mjs';
import {withProtectedListening} from '../k56-offline-shared/first-frame-preview-recovery-v3-jr1.mjs';
import {withExamDeparture} from '../k56-offline-shared/exam-departure-verified-v1.mjs';

export {BUILD,canonical,hash,ExamStore,exportHtml} from './offline-mini-browser-cloud-v1-jr1.mjs';
class MiniListeningRuntime extends withProtectedListening(Base) {
  post(path,body,withPermit){
    // An old pinned Mini shell can still prepare its own legacy attempt.
    const request=path==='/offline/prepare'?{...body,listeningRecoveryClientVersion:1}:body;
    return super.post(path,request,withPermit);
  }
  attachPlayer(options){
    if(this.listeningRecoveryEnabled)return super.attachPlayer(options);
    return Base.prototype.attachPlayer.call(this,options);
  }
}

export const OfflineRuntime=withExamDeparture(MiniListeningRuntime,{taskId:'task2'});
