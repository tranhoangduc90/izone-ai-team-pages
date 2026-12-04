import {ASSETS,ASSET_HASHES,ASSET_BUILD_ID} from './offline-assets-listening-images-v2.mjs';
import {registerExamShell} from './worker-listening-images-v2.mjs';
registerExamShell({build:'term1-k56-skill-fallback-v1',assets:ASSETS,hashes:ASSET_HASHES,assetBuildId:ASSET_BUILD_ID});
