(() => {
  "use strict";
  const glossary = window.DeepSeaDemo.glossary;
  const phrases = Object.keys(glossary).sort((a, b) => b.length - a.length);
  const pattern = new RegExp("\\b(" + phrases.join("|") + ")\\b", "gi");
  const tooltip = document.createElement("span");
  tooltip.id = "demo-vocabulary-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  document.body.append(tooltip);
  let active;
  function hide() {
    active?.removeAttribute("aria-describedby");
    active = null;
    tooltip.hidden = true;
  }
  function show(target) {
    if (active !== target) hide();
    active = target;
    target.setAttribute("aria-describedby", tooltip.id);
    tooltip.textContent = glossary[target.dataset.vocab];
    tooltip.hidden = false;
    const box = target.getClientRects()[0];
    if (!box) return hide();
    const padding = 8;
    const left = Math.max(padding, Math.min(box.left, innerWidth - tooltip.offsetWidth - padding));
    const above = box.top - tooltip.offsetHeight - 5;
    tooltip.style.left = left + "px";
    tooltip.style.top = (above > padding ? above : box.bottom + 5) + "px";
  }
  const decorate = () => {
    for (const paragraph of document.querySelectorAll("#passage-scroll .cbt-passage-paragraph p")) {
      if (paragraph.hasAttribute("data-vocab-ready")) continue;
      paragraph.setAttribute("data-vocab-ready", "");
      // Keep the exact passage text for the original Highlight/Note offset mapping.
      for (const child of Array.from(paragraph.childNodes)) {
        if (child.nodeType !== Node.TEXT_NODE) continue;
        const fragments = child.textContent.split(pattern);
        if (fragments.length === 1) continue;
        const content = document.createDocumentFragment();
        for (const fragment of fragments) {
          const key = fragment.toLowerCase();
          if (!(key in glossary)) {
            content.append(fragment);
            continue;
          }
          const term = document.createElement("span");
          term.tabIndex = 0;
          term.dataset.vocab = key;
          term.textContent = fragment;
          content.append(term);
        }
        child.replaceWith(content);
      }
    }
    if (active && !active.isConnected) hide();
  };
  const root = document.querySelector("#app");
  new MutationObserver(decorate).observe(root, {childList: true, subtree: true});
  function term(event) { return event.target.closest?.("[data-vocab]"); }
  root.addEventListener("pointerover", event => {
    if (event.pointerType === "mouse" && term(event)) show(term(event));
  });
  root.addEventListener("pointerout", event => {
    const target = term(event);
    if (event.pointerType === "mouse" && target && !target.contains(event.relatedTarget) &&
        document.activeElement !== target) hide();
  });
  root.addEventListener("focusin", event => { if (term(event)) show(term(event)); });
  root.addEventListener("focusout", event => { if (term(event)) hide(); });
  document.addEventListener("click", event => {
    const target = term(event);
    if (!target || !window.getSelection()?.isCollapsed) {
      hide();
      return;
    }
    if (target !== active || event.pointerType !== "touch") show(target);
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
  window.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
  decorate();
})();
