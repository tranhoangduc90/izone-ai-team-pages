import {useVerifiedPractice} from './course-route.mjs?v=1';
if(useVerifiedPractice(new URLSearchParams(location.search))){
  await import('./course-direct.mjs?verify=3112b&v=20261225-ideas&verifyBuild=3112c');
}else{
  await import('../lesson4/start.mjs?chain=1&v=20261211-writing-private-profile&ideas=20261215-ideas&picker=20261217c&fashion=20261225&next=20261230&lesson7=1&verifyBuild=3112c');
}
