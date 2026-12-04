const IMAGE_TIMEOUT_MS = 35_000;

async function verifyListeningImages(imageUrls) {
  if (!imageUrls.size) return;
  const pending = new Set();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(
      new Error('Ảnh đề Listening tải quá lâu. Hãy bấm Thử tải lại.'),
      { code: 'LISTENING_IMAGE_TIMEOUT' }
    )), IMAGE_TIMEOUT_MS);
  });
  try {
    await Promise.race([timeout, Promise.all([...imageUrls].map(async url => {
      const image = new Image();
      pending.add(image);
      image.src = url;
      try {
        await image.decode();
      } catch {
        throw Object.assign(new Error('Chưa đọc được ảnh bắt buộc của đề Listening. Hãy bấm Thử tải lại.'),
          { code: 'LISTENING_IMAGE_DECODE_FAILED' });
      }
      pending.delete(image);
    }))]);
  } finally {
    clearTimeout(timer);
    for (const image of pending) image.removeAttribute('src');
  }
}

export async function verifyListeningPreparation(content, config, { baseUrl = location.href } = {}){
  const parts=content?.listening?.sections;
  const controls=config?.listening?.controls;
  if(content?.baseTestSlug!==config?.slug||parts?.length!==4||controls?.length!==40)
    throw Error('Chưa nhận đúng gói đề Listening Term Test 1.');
  const expected=new Set(controls.flatMap(control=>control.kind==='pair'?control.keys:[String(control.number)]));
  const seen=new Set();
  const imageUrls=new Set();
  for(const part of parts){
    if(!part.label||!part.range||typeof part.html!=='string')throw Error('Gói đề Listening thiếu một Part.');
    const fragment=document.createElement('template');
    fragment.innerHTML=part.html;
    if(!fragment.content.textContent.trim())throw Error('Gói đề Listening thiếu chữ đề.');
    for(const slot of fragment.content.querySelectorAll('[data-answer-slot]')){
      const key=slot.dataset.answerSlot;
      if(!expected.has(key)||seen.has(key))throw Error('Vị trí ô trả lời Listening không khớp gói đề.');
      seen.add(key);
    }
    for(const image of fragment.content.querySelectorAll('img')){
      const source=image.getAttribute('src');
      const url=new URL(source||'',baseUrl);
      if(!source||!image.alt.trim()||url.origin!==location.origin)throw Error('Ảnh đề Listening chưa đúng phiên bản.');
      imageUrls.add(url.href);
    }
  }
  if(expected.size!==seen.size)throw Error('Gói đề Listening thiếu ô trả lời.');
  await verifyListeningImages(imageUrls);
  return {parts:parts.length,questions:controls.length,fields:seen.size,images:imageUrls.size};
}
