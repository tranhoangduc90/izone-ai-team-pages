// Same-origin, one-shot lookup. No message listener or access to journal data.
'use strict';
self.postMessage(Intl.DateTimeFormat().resolvedOptions().timeZone);
self.close();
