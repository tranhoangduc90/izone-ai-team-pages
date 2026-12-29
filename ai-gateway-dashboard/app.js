/*
 * Dữ liệu nhận vào: phiên HttpOnly và dữ liệu vận hành từ API production.
 * Việc chính: khôi phục phiên, tải dashboard, lọc lịch sử và gửi các thay đổi có lý do/audit.
 * Kết quả: người vận hành xem và điều chỉnh hệ thống mà không phải nhập mã kỹ thuật.
 * Khi lỗi: giao diện giữ dữ liệu cũ, hiện thông báo rõ; phiên hết hạn sẽ quay về màn hình đăng nhập.
 */
const config = window.AI_GATEWAY_DASHBOARD_CONFIG || {};
const $ = id => document.getElementById(id);
const statusText = { success:'Thành công', failed:'Thất bại', running:'Đang chạy' };
import {createTeacherAuthState} from '../shared/teacher-auth-state.js?v=20261026-startup2';
const authView=createTeacherAuthState({panel:$('loginView'),notice:$('loginNotice'),retry:()=>restoreSession(),hideOnReady:true});
let googleStarted=false;
const state = { authenticated:false, operator:null };
const sessionClient = window.AIGatewaySessionClient.create({ baseUrl:config.API_BASE_URL });

function node(tag, className, textValue) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (textValue !== undefined) element.textContent = textValue;
  return element;
}

function when(value) {
  return value ? new Intl.DateTimeFormat('vi-VN', { dateStyle:'short', timeStyle:'medium',timeZone:'Asia/Ho_Chi_Minh' }).format(new Date(value)) : '—';
}

function seconds(value) {
  return value === null || value === undefined ? '—' : `${(Number(value) / 1000).toFixed(1)} giây`;
}

function toast(message) {
  const box = $('toast');
  box.textContent = message;
  box.style.display = 'block';
  window.setTimeout(() => { box.style.display = 'none'; }, 3600);
}

// Presentation only: keep a failed save beside its own controls until the next try.
const operationFeedbackContexts = new WeakMap();
function beginOperationFeedback(button) {
  if (document.documentElement.dataset.izoneTheme !== 'master170') return;
  const target = button.closest('.worker, .source-tools');
  if (!target) return;
  const previous = operationFeedbackContexts.get(target);
  if (previous?.notice) { previous.notice.textContent = ''; previous.notice.hidden = true; }
  const context = { target, button, notice:previous?.notice };
  operationFeedbackContexts.set(target, context);
  return context;
}
function operationFeedbackError(context, message) {
  if (!context?.target.isConnected || operationFeedbackContexts.get(context.target) !== context) return;
  if (!context.notice) {
    context.notice = node('p', 'm170-operation-feedback');
    context.notice.setAttribute('role', 'alert');
    if (context.target.matches('.source-tools')) context.target.after(context.notice);
    else context.target.append(context.notice);
  }
  context.notice.textContent = message;
  context.notice.hidden = false;
}
function finishOperationFeedback(context) {
  if (!context) return;
  requestAnimationFrame(() => {
    if (context.target.isConnected && operationFeedbackContexts.get(context.target) === context
        && document.activeElement === document.body && document.hasFocus()
        && context.button.isConnected && !context.button.disabled) {
      context.button.focus({ preventScroll:true });
    }
  });
}

function friendlyError(code, fallback) {
  const messages = {
    google_login_required:'Bạn cần đăng nhập Google.',
    google_token_invalid:'Phiên Google đã hết hạn. Hãy đăng nhập lại.',
    dashboard_session_invalid:'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
    dashboard_csrf_rejected:'Yêu cầu thay đổi không vượt qua kiểm tra an toàn. Hãy tải lại trang.',
    google_credential_invalid:'Google không trả về thông tin đăng nhập hợp lệ.',
    google_account_not_allowed:'Tài khoản Google này chưa được cấp quyền.',
    dashboard_origin_forbidden:'Trang hiện tại không được phép gọi dashboard.',
    google_dashboard_auth_not_configured:'Backend chưa hoàn tất cấu hình Google Auth.',
  };
  return messages[code] || fallback || code || 'Không tải được dữ liệu.';
}

async function api(path, { method='GET', body, reason } = {}) {
  if (!state.authenticated) throw new Error('Bạn chưa đăng nhập Google.');
  const headers = {};
  if (reason) {
    headers['x-change-reason'] = encodeURIComponent(reason);
    headers['x-idempotency-key'] = crypto.randomUUID();
  }
  const response = await sessionClient.request(path, { method, headers, body });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const code = payload?.error?.code;
    if (response.status === 401) {
      showLogin(friendlyError(code, `API trả về mã ${response.status}.`));
      initializeGoogle();
    }
    throw new Error(friendlyError(code, `API trả về mã ${response.status}.`));
  }
  return payload;
}

function showLogin(message='', kind='error') {
  authView.signedOut();$('loginNotice').hidden=false;
  generation++;
  if ($('detailDialog').open) $('detailDialog').close();
  clearView();
  for (const id of ['filterSource','filterProduct','filterModel','sourceIp','sourceName','sourceProduct']) $(id).value='';
  $('operatorBadge').textContent='';
  state.authenticated = false;
  state.operator = null;
  $('dashboardView').hidden = true;
  $('operatorBadge').hidden = true;
  $('logoutButton').hidden = true;
  $('loginView').hidden = false;
  $('loginNotice').textContent = message;
  $('loginNotice').dataset.state = message ? kind : 'neutral';
  $('loginNotice').role = message && kind === 'error' ? 'alert' : 'status';
}

function showDashboard() {
  authView.ready();
  $('loginView').hidden = true;
  $('dashboardView').hidden = false;
  $('operatorBadge').textContent = `Đã đăng nhập: ${state.operator?.name || state.operator?.email || ''}`;
  $('operatorBadge').hidden = false;
  $('logoutButton').hidden = false;
}

let generation = 0;
const fmt = n => n.toLocaleString('vi-VN');
const money = x => Number.isFinite(x) ? (x>0 && x<0.000001 ? '<0,000001 USD' : x.toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:6})+' USD') : '—';
function reason(code){
  if(code==='credit_balance_exhausted')return 'Hết credit';
  if(code==='provider_http_429')return 'Giới hạn tốc độ';
  if(['provider_http_401','provider_http_403'].includes(code))return 'Cần kiểm tra khóa và quyền truy cập';
  if(/quota|billing|limit/.test(code))return 'Giới hạn chi tiêu hoặc hạn mức';
  return code || 'Chưa rõ nguyên nhân';
}
const keyStates = {disabled:'Đã khóa',ready:'Sẵn sàng',paused:'Tạm nghỉ',waiting:'Chờ lượt thử',probing:'Đang thử lại'};
function renderOpenAI(data) {
  const accounts = data.accounts;
  const keys = accounts?.keys || [];
  $('snapshot').textContent = 'Cập nhật ' + when(data.asOf) + (accounts ? ' · Đếm lượt từng khóa từ ' + when(accounts.since) : '');
  $('keys').replaceChildren();
  if (!keys.length) $('keys').append(node('p','','Chưa có trạng thái khóa. Bấm Làm mới để thử lại.'));
  const sum = keys.reduce((n,k)=>n+(k.state==='ready'?k.weight:0),0);
  const total = field => keys.reduce((n,k)=>n+k[field],0);
  $('costTotal').textContent = accounts?.started ?
    'Ước trả hôm nay '+money(total('today'))+' · Tháng này '+money(total('month'))+' · Tiết kiệm tháng này '+money(total('savedMonth'))+' · Ghi nhận từ '+when(accounts.started) +
    (accounts.failures || total('missing') ? ' · Thiếu dữ liệu, tổng chưa đầy đủ.' : '') :
    'Chưa có dữ liệu chi phí. Bấm Làm mới để thử lại.';
  for (const k of keys) {
    const card = node('article','oa-key');
    const head = node('div','oa-key-head');
    head.append(node('strong','',k.name),node('span','status status-'+(k.state==='ready'?'success':['paused','disabled'].includes(k.state)?'failed':'running'),keyStates[k.state] || 'Chưa rõ'));
    const costs=node('div','oa-costs');
    for (const [label,value] of [['Ước trả hôm nay',k.today],['Ước trả tháng này',k.month]]){
      const block=node('div');
      block.append(node('small','',label),node('b','',money(value)));
      costs.append(block);
    }
    const line=node('div','oa-details');
    line.append(node('span','',fmt(k.calls)+' lượt'),node('span','', 'Trọng số '+k.weight+' · '+(sum && k.state==='ready'?100*k.weight/sum:0).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%'));
    card.append(head,costs);
    card.append(node('p','oa-saving','Tiết kiệm ước tính · Hôm nay '+money(k.savedToday)+' · Tháng này '+money(k.savedMonth)));
    const quota=node('div','oa-incentive');
    if(k.allowance){
      quota.append(node('strong','','Token ưu đãi · Ước tính theo tổ chức'));
      for(const g of k.allowance){
        const r=node('div','oa-quota');
        const label=g.band==='large'?'1 triệu':'10 triệu';
        r.append(node('span','',label+' · Đã dùng '+fmt(g.used)),node('b','','Còn '+fmt(g.remaining)));
        quota.append(r);
        if(g.held)quota.append(node('small','','Đang giữ chỗ '+fmt(g.held)+' token'));
      }
    }else quota.append(node('span','','Chưa xác minh ưu đãi. Tính theo giá tiêu chuẩn.'));
    card.append(quota,line);
    if(k.reason) card.append(node('p','oa-warning',reason(k.reason)+(k.resumeAt?' · Thử từ '+when(k.resumeAt):' · Chờ xử lý thủ công')));
    if(k.missing) card.append(node('p','oa-warning',fmt(k.missing)+' lượt chưa tính được chi phí.'));
    const log=node('details','oa-log');
    log.append(node('summary','','Lịch sử trạng thái · '+fmt(k.probes||0)+' lượt kiểm tra tháng này'));
    if(!k.events?.length) log.append(node('p','','Chưa ghi nhận thay đổi.'));
    for(const e of k.events||[])log.append(node('p','',when(e.at_time)+' · '+(e.transition==='recovered'?'Đã phục hồi':reason(e.reason)+' ('+e.reason+')')));
    card.append(log);
    $('keys').append(card);
  }
  const counts = {success:0,failed:0,running:0};
  const volume = day => day.success+day.failed+day.running;
  const max = Math.max(1,...data.daily.map(volume));
  const chart = $('daily');
  chart.replaceChildren();
  for(const day of data.daily) {
    const date=day.date.slice(5).split('-').reverse().join('/');
    const col=node('div','oa-column');
    const bar=node('div','oa-bar');
    const desc=[date];
    for(const key of Object.keys(counts)){
      const count=day[key];
      counts[key]+=count;
      desc.push(statusText[key]+' '+fmt(count));
      const segment=node('div','oa-'+key);
      segment.style.height=(100*count/max)+'%';
      bar.append(segment);
    }
    col.title=desc.join(' · ');
    col.setAttribute('aria-label',col.title);
    col.append(node('b','',fmt(volume(day))),bar,node('span','',date));
    chart.append(col);
  }
  $('totals').replaceChildren(node('span','label','Tổng lượt gọi'),node('strong','oa-total',fmt(volume(counts))));
  for(const key of Object.keys(counts)){
    const line=node('div','oa-details');
    line.append(node('span','',statusText[key]),node('b','',fmt(counts[key])));
    $('totals').append(line);
  }
}

async function refreshAll() {
  const turn=++generation;
  const params=new URLSearchParams({view:'openai',days:$('usageDays').value,status:$('filterStatus').value,
    product:$('filterProduct').value.trim(),model:$('filterModel').value.trim(),source:$('filterSource').value.trim(),limit:'100'});
  $('refreshAll').disabled=true;
  $('snapshot').textContent='Đang tải dữ liệu OpenAI…';
  $('historyStatus').textContent='Đang tải lịch sử…';
  try {
    const data=await api('/summary?'+params);
    if(turn!==generation || !state.authenticated) return;
    if(data?.view!=='openai' || !Array.isArray(data.daily) || !Array.isArray(data.items)) throw new Error('Thiếu dữ liệu OpenAI.');
    renderOpenAI(data);
    renderHistory(data);
    $('historyStatus').textContent='Hiển thị '+fmt(data.items.length)+' / '+fmt(data.matched)+' lượt phù hợp · '+$('usageDays').selectedOptions[0].textContent;
  } catch(error) {
    if(turn!==generation) return;
    clearView();
    $('snapshot').textContent='Không tải được dữ liệu OpenAI. Bấm Làm mới để thử lại.';
    $('historyStatus').textContent='Không tải được lịch sử. Kiểm tra bộ lọc và bấm Tìm lại.';
  } finally { if(turn===generation) $('refreshAll').disabled=false; }
}
function clearView(){
  for(const id of ['costTotal','keys','totals','daily','historyBody','detailBody']) $(id).replaceChildren();
  $('historyEmpty').hidden=true;
}
function renderHistory(data) {
  const body = $('historyBody');
  body.replaceChildren();
  $('historyEmpty').hidden=false;
  $('historyEmpty').style.display = data.items?.length ? 'none' : 'block';
  for (const item of data.items || []) {
    const row = document.createElement('tr');
    row.tabIndex = 0;
    const source = document.createElement('td');
    source.append(node('div', 'source-name', item.source_machine_name || 'Chưa đặt tên'), node('div', 'source-ip', item.source_ip));
    const status = node('span', `status status-${item.status}`, statusText[item.status] || item.status);
    const values = [when(item.started_at), source, item.product_id, item.provider_model, status, 'OpenAI', seconds(item.latency_ms), `${item.operation_id.slice(0, 8)}…`];
    for (const value of values) {
      const cell = document.createElement('td');
      if (value instanceof Node) cell.append(value); else cell.textContent = value;
      row.append(cell);
    }
    row.addEventListener('click', () => void openDetail(item.operation_id));
    row.addEventListener('keydown', event => { if (event.key === 'Enter') void openDetail(item.operation_id); });
    body.append(row);
  }
}

async function saveSourceMachine() {
  const body = { ip_address:$('sourceIp').value.trim(), display_name:$('sourceName').value.trim(), product_hint:$('sourceProduct').value.trim() };
  await api('/sources', { method:'POST', body, reason:`Đặt tên máy gọi theo IP ${body.ip_address}` });
  toast('Đã lưu tên máy và cập nhật lịch sử theo IP.');
  $('filterSource').value = body.display_name;
  await refreshAll();
}

async function openDetail(operationId) {
  try {
    const turn=generation;
    const data = await api(`/requests/${encodeURIComponent(operationId)}`);
    if (!state.authenticated || generation!==turn) return;
    const direct = (data.attempts || []).filter(a=>a.provider==='openai');
    if (!direct.length) throw new Error('Không tìm thấy lượt OpenAI cho yêu cầu này.');
    const container = $('detailBody');
    container.replaceChildren();
    const grid = node('div', 'detail-grid');
    const details = [
      ['Mã request', data.operation_id],
      ['Nguồn gọi', `${data.source_machine_name || 'Chưa đặt tên'} · ${data.source_ip}`],
      ['Sản phẩm', data.product_id], ['Model', [direct.at(-1).provider_model || data.provider_model, data.thinking_level].filter(Boolean).join(' · ') || '—'],
      ['Lượt OpenAI cuối', statusText[direct.at(-1).status] || '—'],
      ['Số lần gọi OpenAI', direct.length],
      ['Nhận lúc', when(data.received_at || data.started_at)], ['Hoàn tất', when(data.completed_at)], ['Độ trễ', seconds(data.latency_ms)],
    ];
    for (const [label, value] of details) {
      const item = node('div', 'detail-item');
      item.append(node('span', '', label), node('strong', '', String(value)));
      grid.append(item);
    }
    container.append(grid, node('h3', '', 'Các lần gọi OpenAI'));
    const timeline = node('div', 'timeline');
    for (const attempt of direct) {
      const box = node('div', 'attempt');
      const description = node('div');
      description.append(node('strong', '', `OpenAI · ${attempt.provider_model || 'Chưa rõ model'}`), node('div', 'meta', `${statusText[attempt.status] || attempt.status}${attempt.error_code ? ` · ${attempt.error_code}` : attempt.status==='failed' ? ' · Không có mã lỗi' : ''}`));
      box.append(node('div', 'num', String(attempt.attempt_no)), description, node('div', 'meta', seconds(attempt.latency_ms)));
      timeline.append(box);
    }
    container.append(timeline, node('p', 'payload-note', 'Nội dung dưới đây có thể chứa dữ liệu học viên. Lượt xem này đã được ghi audit.'));
    container.append(node('h3', '', 'Yêu cầu gốc · có thể chứa mã tương thích'));
    const requestPre = document.createElement('pre'); requestPre.textContent = JSON.stringify(data.request_payload, null, 2); container.append(requestPre);
    container.append(node('h3', '', 'Phản hồi gốc của yêu cầu'));
    const responsePre = document.createElement('pre'); responsePre.textContent = JSON.stringify(data.response_payload, null, 2); container.append(responsePre);
    $('detailDialog').showModal();
  } catch (error) { toast(`Lỗi: ${error.message}`); }
}

async function connectAfterGoogleLogin(credential) {
  const session = await sessionClient.login(credential);
  state.authenticated = true;
  state.operator = session.operator;
  showDashboard();
  await refreshAll();
}

function initializeGoogle(attempt = 0) {
  if(attempt===0){if(googleStarted)return;googleStarted=true;const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onerror=()=>{googleStarted=false;authView.failed(new Error('Không tải được đăng nhập Google. Hãy thử lại.'));};document.head.append(script);}
  if (!config.API_BASE_URL || !config.GOOGLE_CLIENT_ID) {
    showLogin('Trang chưa được cấu hình đầy đủ.');
    return;
  }
  if (!window.google?.accounts?.id) {
    if (attempt < 40) window.setTimeout(() => initializeGoogle(attempt + 1), 200);
    else showLogin('Không tải được nút đăng nhập Google.');
    return;
  }
  window.google.accounts.id.initialize({
    client_id:config.GOOGLE_CLIENT_ID,
    auto_select:false,
    cancel_on_tap_outside:false,
    callback:response => {
      const credential = response.credential || '';
      $('loginNotice').textContent = '';
      if (!credential) { showLogin('Google không trả về phiên đăng nhập.'); return; }
      void connectAfterGoogleLogin(credential).catch(error => {
        showLogin(friendlyError(error.code, error.message));
        initializeGoogle();
      });
    },
  });
  $('googleSignInButton').replaceChildren();
  window.google.accounts.id.renderButton($('googleSignInButton'), { type:'standard', theme:'outline', size:'large', shape:'pill', text:'signin_with', locale:'vi' });
}

$('logoutButton').addEventListener('click', () => {
  const button = $('logoutButton');
  button.disabled = true;
  void sessionClient.logout().then(() => {
    window.google?.accounts?.id?.disableAutoSelect();
    showLogin('Bạn đã đăng xuất khỏi dashboard.', 'neutral');
    initializeGoogle();
  }).catch(error => toast(`Không thể đăng xuất: ${friendlyError(error.code, error.message)}`))
    .finally(() => { button.disabled = false; });
});
$('refreshAll').addEventListener('click', () => void refreshAll());
$('usageDays').addEventListener('change', () => void refreshAll());
$('applyHistory').addEventListener('click', () => void refreshAll());
$('saveSource').addEventListener('click', () => {
  const feedback = beginOperationFeedback($('saveSource'));
  void saveSourceMachine().catch(error => {
    toast(`Lỗi: ${error.message}`);
    operationFeedbackError(feedback, `Lỗi: ${error.message}`);
  });
});
$('closeDialog').addEventListener('click', () => $('detailDialog').close());
const detailDialog = $('detailDialog');
let backdropPointer = null;
function outsideDetail(event) {
  const box = detailDialog.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
}
detailDialog.addEventListener('pointerdown', event => {
  backdropPointer = event.button === 0 && outsideDetail(event) ? event.pointerId : null;
});
detailDialog.addEventListener('pointercancel', () => { backdropPointer = null; });
detailDialog.addEventListener('pointerup', event => {
  const close = backdropPointer === event.pointerId && outsideDetail(event);
  backdropPointer = null;
  if (close) detailDialog.close();
});
$('detailDialog').addEventListener('close', () => {
  backdropPointer = null;
  if (document.documentElement.dataset.izoneTheme !== 'master170') return;
  const trigger = document.activeElement;
  if (trigger?.closest('#historyBody')) trigger.scrollIntoView({ block:'nearest', behavior:'instant' });
});

async function restoreSession() {
  authView.checking();$('loginNotice').dataset.state='pending';
  try {
    const session = await sessionClient.restore();
    if (session) {
      state.authenticated = true;
      state.operator = session.operator;
      showDashboard();
      await refreshAll();
      return;
    }
    showLogin();initializeGoogle();
  } catch (error) {
    authView.failed(error);$('loginNotice').dataset.state='error';$('loginNotice').role='alert';
    $('loginNotice').textContent=friendlyError(error.code,'Không kiểm tra được phiên đăng nhập.');
    if(authView.needsLogin)initializeGoogle();
  }
}

void restoreSession();
