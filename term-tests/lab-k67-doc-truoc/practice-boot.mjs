import { createPracticeApi } from "./practice-api.mjs";

const root = new URL("./", import.meta.url);
const fetchAsset = window.fetch.bind(window);
const notice = document.querySelector("#local-practice-status");

new ResizeObserver(() => {
  document.documentElement.style.setProperty("--local-notice-height", notice.offsetHeight + "px");
}).observe(notice);

async function setup() {
  const response = await fetchAsset(new URL("exam.json", root));
  if (!response.ok) throw new Error("Không tải được đề thử.");
  const servePractice = createPracticeApi({ exam: await response.json(), storage: window.localStorage });
  window.fetch = (input, options) => {
    const request = new Request(input instanceof Request ? input : new URL(input, location.href), options);
    const url = new URL(request.url);
    if (url.origin === location.origin && url.pathname.startsWith("/api/")) return servePractice(request);
    if (url.origin === location.origin && url.pathname.startsWith(root.pathname)) return fetchAsset(request);
    return Promise.reject(new TypeError("Bản thử chỉ đọc dữ liệu nằm trong trang GitHub Pages."));
  };
  await import("./assets/index-CSI0fm3A.js");
}

setup().catch((error) => {
  notice.textContent = "Chưa mở được bản thử. Hãy tải lại trang hoặc kiểm tra quyền lưu dữ liệu của trình duyệt.";
  console.error(error);
});
