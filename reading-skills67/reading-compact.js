// Keep the original actions and their disabled states. The compact menu delegates to them.
(() => {
  const menu = document.createElement('dialog');
  menu.className = 'workspace-menu';
  menu.setAttribute('aria-label','Công cụ và trạng thái');
  document.body.append(menu);
  function control(label, callback) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = label;
    button.onclick = callback;
    return button;
  }
  function install() {
    const footer = document.querySelector('footer');
    if (!footer || footer.querySelector('.compact-menu')) return;
    const more = control('•••', () => {
      const info = document.createElement('p');
      info.textContent = [...document.querySelectorAll('.learner > :first-child, #progress, #progress-label, #save-state, .demo-state-card:not([hidden]), #attempt-status:not([hidden])')]
        .map(node => node.textContent.trim()).filter(Boolean).join(' · ');
      menu.replaceChildren(info);
      const actions = document.querySelectorAll('footer [data-font], footer [data-action="notes"], footer [data-action="tools"], footer [data-action="history"], footer [data-action="review"], .learner button');
      for (const action of actions) {
        if (action.hidden) continue;
        const button = control(action.getAttribute('aria-label') || action.textContent, () => {
          menu.close();
          action.click();
        });
        button.disabled = action.disabled;
        menu.append(button);
      }
      menu.append(control('Đóng', () => menu.close()));
      menu.showModal();
    });
    more.classList.add('compact-menu');
    more.setAttribute('aria-label','Thêm công cụ');
    more.setAttribute('aria-haspopup','dialog');
    footer.append(more);
  }
  install();
  new MutationObserver(install).observe(document.querySelector('#app'), {subtree:true,childList:true});
})();
