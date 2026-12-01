const $ = (s) => document.querySelector(s);
const state = { token: localStorage.getItem('ktx_token'), user: null, page: 'home' };
const roleNames = { sinh_vien: 'Sinh viÃªn', quan_ly: 'Ban quáº£n lÃ½', ban_giam_hieu: 'Ban giÃ¡m hiá»‡u' };
const navByRole = {
  sinh_vien: [['home','âŒ‚','Tá»•ng quan'],['rooms','â–¦','ÄÄƒng kÃ½ chá»— á»Ÿ'],['profile','â—Ž','ThÃ´ng tin cÃ¡ nhÃ¢n'],['invoices','â–¤','HÃ³a Ä‘Æ¡n']],
  quan_ly: [['home','âŒ‚','Tá»•ng quan'],['registrations','â‡„','Duyá»‡t Ä‘Æ¡n Ä‘Äƒng kÃ½'],['students','â™™','Quáº£n lÃ½ sinh viÃªn'],['rooms','â–¦','Quáº£n lÃ½ phÃ²ng'],['invoices','â–¤','Quáº£n lÃ½ thu phÃ­'],['assets','â–£','TÃ i sáº£n']],
  ban_giam_hieu: [['home','âŒ‚','Tá»•ng quan'],['reports','â–¥','Thá»‘ng kÃª, bÃ¡o cÃ¡o'],['students','â™™','Thá»‘ng kÃª sinh viÃªn'],['rooms','â–¦','Thá»‘ng kÃª phÃ²ng'],['invoices','â–¤','BÃ¡o cÃ¡o thu phÃ­']]
};

async function api(url, options={}) {
  const headers = { 'Content-Type':'application/json', ...(options.headers||{}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(`/api${url}`, { ...options, headers });
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.error || 'CÃ³ lá»—i xáº£y ra.');
  return data;
}

function toast(msg) {
  const el=$('#toast');
  el.textContent=msg;
  el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2600);
}

function money(v) {
  return new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(Number(v||0));
}

function date(v) {
  return v ? new Date(v).toLocaleDateString('vi-VN') : 'â€”';
}

function pill(status) {
  const labels={cho_duyet:'Chá» duyá»‡t',da_duyet:'ÄÃ£ duyá»‡t',tu_choi:'Tá»« chá»‘i',da_tra_phong:'ÄÃ£ tráº£ phÃ²ng',chua_thanh_toan:'ChÆ°a thanh toÃ¡n',thanh_toan_mot_phan:'Thanh toÃ¡n má»™t pháº§n',da_thanh_toan:'ÄÃ£ thanh toÃ¡n',con_cho:'CÃ²n chá»—',da_day:'ÄÃ£ Ä‘áº§y',bao_tri:'Báº£o trÃ¬'};
  const cls=['da_duyet','da_thanh_toan','con_cho'].includes(status)?'green':['cho_duyet','thanh_toan_mot_phan'].includes(status)?'orange':['tu_choi','bao_tri'].includes(status)?'red':'blue';
  return `<span class="pill ${cls}">${labels[status]||status||'â€”'}</span>`;
}

function setPage(page) {
  state.page=page;
  const items=navByRole[state.user.role]||[];
  const current=items.find(x=>x[0]===page)||items[0];
  $('#pageTitle').textContent=current[2];
  $('#pageCrumb').textContent=current[2];
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));
  renderPage().catch(e=>toast(e.message));
}

function shell() {
  $('#loginView').classList.add('hidden');
  $('#appView').classList.remove('hidden');
  $('#sideName').textContent=state.user.fullName;
  $('#sideRole').textContent=roleNames[state.user.role];
  $('#topName').textContent=state.user.fullName;
  $('#avatar').textContent=state.user.fullName.charAt(0);
  $('#nav').innerHTML=(navByRole[state.user.role]||[]).map(([p,icon,label],i)=>`<button class="nav-item ${i===0?'active':''}" data-page="${p}"><span class="nav-icon">${icon}</span>${label}</button>`).join('');
  $('#nav').onclick=e=>{
    const b=e.target.closest('[data-page]');
    if(b)setPage(b.dataset.page);
  };
  setPage('home');
}

async function login(event) {
  event.preventDefault();
  $('#loginError').textContent='';
  const form=new FormData(event.target);
  try {
    const result=await api('/auth/login',{method:'POST',body:JSON.stringify({username:form.get('username'),password:form.get('password')})});
    state.token=result.token;
    state.user=result.user;
    localStorage.setItem('ktx_token',state.token);
    shell();
  } catch(e) {
    $('#loginError').textContent=e.message;
  }
}

function logout() {
  localStorage.removeItem('ktx_token');
  state.token=null;
  state.user=null;
  $('#appView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#loginForm').reset();
}

function intro(title,desc,action='') {
  return `<div class="page-intro"><div><h2>${title}</h2><p>${desc}</p></div>${action}</div>`;
}

function stat(label,value,foot='') {
  return `<div class="stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`;
}

function panel(title,body) {
  return `<div class="panel"><div class="panel-head"><h3>${title}</h3></div>${body}</div>`;
}

function table(headers,rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan="10" class="empty">ChÆ°a cÃ³ dá»¯ liá»‡u</td></tr>'}</tbody></table></div>`;
}

async function renderPage() {
  const page=state.page, role=state.user.role;
  if(page==='home') return renderHome();
  if(page==='rooms' && role==='sinh_vien') return renderAvailableRooms();
  if(page==='profile') return renderProfile();
  if(page==='invoices') return renderInvoices();
  if(page==='registrations') return renderRegistrations();
  if(page==='students') return renderStudents();
  if(page==='rooms') return renderManagerRooms();
  if(page==='assets') return renderAssets();
  if(page==='reports') return renderReports();
}

async function renderHome() {
  const d=await api('/dashboard');
  if(state.user.role==='sinh_vien') {
    $('#content').innerHTML=intro('Xin chÃ o, '+state.user.fullName,'Theo dÃµi thÃ´ng tin lÆ°u trÃº vÃ  cÃ¡c khoáº£n phÃ­ cá»§a báº¡n.')+
      `<div class="stats">${stat('MÃ£ sinh viÃªn',d.student?.student_code||'ChÆ°a liÃªn káº¿t','Há»“ sÆ¡ sinh viÃªn')}${stat('ÄÆ¡n Ä‘Äƒng kÃ½',d.registrations.length,'Táº¥t cáº£ tráº¡ng thÃ¡i')}${stat('HÃ³a Ä‘Æ¡n',d.invoices.length,'HÃ³a Ä‘Æ¡n Ä‘Ã£ láº­p')}${stat('Phiáº¿u pháº¡t',d.fines.length,'Theo dÃµi vi pháº¡m')}</div>`+
      panel('ÄÆ¡n Ä‘Äƒng kÃ½ gáº§n Ä‘Ã¢y',table(['PhÃ²ng','Khu','NgÃ y báº¯t Ä‘áº§u','Tráº¡ng thÃ¡i'],d.registrations.slice(0,5).map(r=>`<tr><td>${r.room_code}</td><td>${r.area_name}</td><td>${date(r.requested_from)}</td><td>${pill(r.status)}</td></tr>`).join('')));
    return;
  }
  if(role==='ban_giam_hieu') {
    $('#content').innerHTML=intro('Tá»•ng quan Ä‘iá»u hÃ nh','Sá»‘ liá»‡u tá»•ng há»£p hoáº¡t Ä‘á»™ng kÃ½ tÃºc xÃ¡.')+
      `<div class="stats">${stat('Tá»•ng sinh viÃªn',d.students,'Há»“ sÆ¡ sinh viÃªn')}${stat('Tá»•ng phÃ²ng',d.rooms,`Sá»©c chá»©a ${d.capacity}`)}${stat('Doanh thu',money(d.revenue),'ÄÃ£ thu thá»±c táº¿')}${stat('CÃ´ng ná»£',money(d.debt),'CÃ²n pháº£i thu')}</div>`+
      panel('TÃ¬nh hÃ¬nh thu phÃ­',`<div class="chart-bars">${(d.monthly||[]).slice().reverse().map(m=>`<div class="bar-col"><div class="bar-track"><div class="bar-fill" style="height:${Math.max(2,Number(m.revenue)/(Math.max(1,...d.monthly.map(x=>Number(x.revenue)))*1)*100)}%"></div></div><div class="bar-label">${m.month}</div></div>`).join('')||'<div class="empty">ChÆ°a cÃ³ dá»¯ liá»‡u thanh toÃ¡n</div>'}</div>`);
    return;
  }
  $('#content').innerHTML=intro('Tá»•ng quan quáº£n lÃ½','Theo dÃµi hoáº¡t Ä‘á»™ng vÃ  xá»­ lÃ½ cÃ´ng viá»‡c trong kÃ½ tÃºc xÃ¡.')+
    `<div class="stats">${stat('Sinh viÃªn',d.students,'Tá»•ng há»“ sÆ¡')}${stat('PhÃ²ng á»Ÿ',d.rooms,`Sá»©c chá»©a ${d.capacity}`)}${stat('ÄÆ¡n chá» duyá»‡t',d.pendingRegistrations,'Cáº§n xá»­ lÃ½')}${stat('CÃ´ng ná»£',money(d.debt),'Tá»•ng khoáº£n cÃ²n pháº£i thu')}</div>`+
    panel('Thu phÃ­ Ä‘Ã£ ghi nháº­n',`<div class="stat-value">${money(d.revenue)}</div><div class="stat-foot">Tá»•ng tiá»n thanh toÃ¡n Ä‘Ã£ ghi nháº­n trong há»‡ thá»‘ng</div>`);
}
async function renderAvailableRooms() {
  const rooms=await api('/rooms/available');
  $('#content').innerHTML=intro('ÄÄƒng kÃ½ chá»— á»Ÿ','Chá»n phÃ²ng cÃ²n chá»— vÃ  gá»­i yÃªu cáº§u Ä‘áº¿n ban quáº£n lÃ½.')+
    panel('PhÃ²ng Ä‘ang cÃ²n chá»—',table(['PhÃ²ng','Khu','Loáº¡i phÃ²ng','Sá»©c chá»©a','Äang á»Ÿ','CÃ²n trá»‘ng','GiÃ¡/thÃ¡ng',''],rooms.map(r=>`<tr><td><b>${r.room_code}</b></td><td>${r.area_name}</td><td>${r.room_type}</td><td>${r.capacity}</td><td>${r.occupied}</td><td>${r.remaining}</td><td>${money(r.monthly_price)}</td><td><button class="btn-sm" onclick="openRegister(${r.id})">ÄÄƒng kÃ½</button></td></tr>`).join('')));
}

window.openRegister=(id)=>{
  const from=prompt('NgÃ y báº¯t Ä‘áº§u á»Ÿ (YYYY-MM-DD):');
  if(!from)return;
  const note=prompt('Ghi chÃº (khÃ´ng báº¯t buá»™c):')||'';
  api('/registrations',{method:'POST',body:JSON.stringify({roomId:id,requestedFrom:from,note})})
    .then(r=>{toast(r.message);setPage('home')})
    .catch(e=>toast(e.message));
};

async function renderProfile() {
  const p=await api('/student/profile');
  $('#content').innerHTML=intro('ThÃ´ng tin cÃ¡ nhÃ¢n','ThÃ´ng tin há»“ sÆ¡ sinh viÃªn Ä‘Æ°á»£c liÃªn káº¿t vá»›i tÃ i khoáº£n Ä‘Äƒng nháº­p.')+
    panel('Há»“ sÆ¡ sinh viÃªn',p?table(['MÃ£ sinh viÃªn','Há» vÃ  tÃªn','NgÃ y sinh','Giá»›i tÃ­nh','Lá»›p','Khoa','Äiá»‡n thoáº¡i','Email','Äá»‹a chá»‰'],`<tr><td>${p.student_code}</td><td>${p.full_name}</td><td>${date(p.date_of_birth)}</td><td>${p.gender||'â€”'}</td><td>${p.class_name||'â€”'}</td><td>${p.faculty||'â€”'}</td><td>${p.phone||'â€”'}</td><td>${p.email||'â€”'}</td><td>${p.address||'â€”'}</td></tr>`):'<div class="empty">TÃ i khoáº£n chÆ°a Ä‘Æ°á»£c liÃªn káº¿t há»“ sÆ¡.</div>');
}

async function renderInvoices() {
  const rows=state.user.role==='sinh_vien'
    ?await api('/student/invoices')
    :await api('/manager/invoices');

  $('#content').innerHTML=intro('HÃ³a Ä‘Æ¡n vÃ  thu phÃ­','Theo dÃµi hÃ³a Ä‘Æ¡n, khoáº£n Ä‘Ã£ thu vÃ  sá»‘ tiá»n cÃ²n pháº£i thanh toÃ¡n.',
    state.user.role==='quan_ly'?'<button class="btn primary" onclick="invoiceForm()">+ Táº¡o hÃ³a Ä‘Æ¡n</button>':'')+
    panel('Danh sÃ¡ch hÃ³a Ä‘Æ¡n',table(
      ['MÃ£ hÃ³a Ä‘Æ¡n','Sinh viÃªn','Ká»³','Tá»•ng tiá»n','ÄÃ£ thanh toÃ¡n','CÃ²n láº¡i','Háº¡n thanh toÃ¡n','Tráº¡ng thÃ¡i',...(state.user.role==='quan_ly'||state.user.role==='sinh_vien'?['Thao tÃ¡c']:[])],
      rows.map(i=>{
        const remain=Number(i.total_amount)-Number(i.paid_amount||0);
        return `<tr>
          <td>${i.invoice_code}</td>
          <td>${i.full_name||'Cá»§a tÃ´i'}</td>
          <td>${i.billing_month}/${i.billing_year}</td>
          <td>${money(i.total_amount)}</td>
          <td>${money(i.paid_amount)}</td>
          <td>${money(remain)}</td>
          <td>${date(i.due_date)}</td>
          <td>${pill(i.status)}${state.user.role==='sinh_vien' && remain>0 && Number(i.overdue_days)>0?`<div class="small danger-text">QuÃ¡ háº¡n ${i.overdue_days} ngÃ y</div>`:''}</td>
          ${state.user.role==='quan_ly'
            ?`<td>${remain>0?`<button class="btn-sm success" onclick="recordPayment(${i.id},${remain})">Ghi nháº­n thu</button>`:''}</td>`
            :state.user.role==='sinh_vien'
              ?`<td>${remain>0?`<button class="btn-sm success" onclick="simulatePay(${i.id})">XÃ¡c nháº­n thanh toÃ¡n</button>`:'â€”'}</td>`
              :''}
        </tr>`;
      }).join('')
    ));
}

// Thanh toÃ¡n mÃ´ phá»ng, khÃ´ng phÃ¡t sinh giao dá»‹ch tiá»n tháº­t
window.simulatePay=async(id)=>{
  if(!confirm('XÃ¡c nháº­n thanh toÃ¡n hÃ³a Ä‘Æ¡n nÃ y? ÄÃ¢y lÃ  chá»©c nÄƒng mÃ´ phá»ng, khÃ´ng phÃ¡t sinh giao dá»‹ch tiá»n tháº­t.'))return;
  try {
    const r=await api(`/student/invoices/${id}/simulate-payment`,{
      method:'POST',
      body:JSON.stringify({method:'demo'})
    });
    toast(r.message);
    renderInvoices();
  } catch(e) {
    toast(e.message);
  }
};

window.invoiceForm=async()=>{
  const students=await api('/manager/students');
  const studentId=prompt('Nháº­p ID há»“ sÆ¡ sinh viÃªn (xem trong danh sÃ¡ch sinh viÃªn):');
  if(!studentId)return;

  const month=prompt('ThÃ¡ng láº­p hÃ³a Ä‘Æ¡n (1-12):',new Date().getMonth()+1);
  const year=prompt('NÄƒm:',new Date().getFullYear());
  const roomFee=prompt('Tiá»n phÃ²ng:','500000');
  const electricityFee=prompt('Tiá»n Ä‘iá»‡n:','0');
  const waterFee=prompt('Tiá»n nÆ°á»›c:','0');
  const otherFee=prompt('Khoáº£n khÃ¡c:','0');
  const dueDate=prompt('Háº¡n thanh toÃ¡n (YYYY-MM-DD):');

  if(!month||!year||!dueDate)return;

  try {
    const r=await api('/manager/invoices',{
      method:'POST',
      body:JSON.stringify({
        studentId:Number(studentId),
        month:Number(month),
        year:Number(year),
        roomFee:Number(roomFee),
        electricityFee:Number(electricityFee),
        waterFee:Number(waterFee),
        otherFee:Number(otherFee),
        dueDate
      })
    });
    toast(r.message);
    renderInvoices();
  } catch(e) {
    toast(e.message);
  }
};

window.recordPayment=async(id,remaining)=>{
  const amount=prompt('Nháº­p sá»‘ tiá»n nháº­n (cÃ²n '+money(remaining)+'):',String(remaining));
  if(!amount)return;

  const method=prompt('PhÆ°Æ¡ng thá»©c: tien_mat / chuyen_khoan / khac','tien_mat');

  try {
    const r=await api(`/manager/invoices/${id}/payments`,{
      method:'POST',
      body:JSON.stringify({amount:Number(amount),method})
    });
    toast(r.message);
    renderInvoices();
  } catch(e) {
    toast(e.message);
  }
};

async function renderRegistrations() {
  const rows=await api('/manager/registrations');

  $('#content').innerHTML=intro('Duyá»‡t Ä‘Æ¡n Ä‘Äƒng kÃ½','Kiá»ƒm tra yÃªu cáº§u chá»— á»Ÿ vÃ  xÃ¡c nháº­n káº¿t quáº£.')+
    panel('CÃ¡c Ä‘Æ¡n Ä‘Äƒng kÃ½',table(
      ['Sinh viÃªn','MÃ£ SV','PhÃ²ng','Khu','Tá»« ngÃ y','Äáº¿n ngÃ y','Ghi chÃº','Tráº¡ng thÃ¡i','Thao tÃ¡c'],
      rows.map(r=>`<tr>
        <td>${r.full_name}</td>
        <td>${r.student_code}</td>
        <td>${r.room_code}</td>
        <td>${r.area_name}</td>
        <td>${date(r.requested_from)}</td>
        <td>${date(r.requested_to)}</td>
        <td>${r.note||'â€”'}</td>
        <td>${pill(r.status)}</td>
        <td>${r.status==='cho_duyet'
          ?`<button class="btn-sm success" onclick="decide(${r.id},'da_duyet')">Duyá»‡t</button>
            <button class="btn-sm danger" onclick="decide(${r.id},'tu_choi')">Tá»« chá»‘i</button>`
          :r.status==='da_duyet'
            ?`<button class="btn-sm" onclick="checkout(${r.id})">XÃ¡c nháº­n tráº£ phÃ²ng</button>`
            :''}
        </td>
      </tr>`).join('')
    ));
}

window.decide=async(id,decision)=>{
  try {
    const r=await api(`/manager/registrations/${id}`,{
      method:'PATCH',
      body:JSON.stringify({decision})
    });
    toast(r.message);
    renderRegistrations();
  } catch(e) {
    toast(e.message);
  }
};

window.checkout=async(id)=>{
  if(!confirm('XÃ¡c nháº­n sinh viÃªn Ä‘Ã£ tráº£ phÃ²ng?'))return;
  try {
    const r=await api(`/manager/registrations/${id}/checkout`,{method:'POST'});
    toast(r.message);
    renderRegistrations();
  } catch(e) {
    toast(e.message);
  }
};

// Danh sÃ¡ch sinh viÃªn
async function renderStudents() {
  const rows=await api(state.user.role==='ban_giam_hieu'?'/board/students':'/manager/students');
  const isManager=state.user.role==='quan_ly';

  const action=isManager
    ?'<button class="btn primary" onclick="studentForm()">+ ThÃªm sinh viÃªn</button>'
    :'';

  const headers=[
    'ID há»“ sÆ¡','MÃ£ SV','Há» vÃ  tÃªn','Lá»›p','Khoa','Äiá»‡n thoáº¡i','Email',
    ...(isManager?['TÃ i khoáº£n','Tráº¡ng thÃ¡i','Thao tÃ¡c']:[])
  ];

  const body=rows.map(s=>`<tr>
    <td>${s.id||'â€”'}</td>
    <td>${escapeHtml(s.student_code)}</td>
    <td>${escapeHtml(s.full_name)}</td>
    <td>${escapeHtml(s.class_name||'â€”')}</td>
    <td>${escapeHtml(s.faculty||'â€”')}</td>
    <td>${escapeHtml(s.phone||'â€”')}</td>
    <td>${escapeHtml(s.email||'â€”')}</td>
    ${isManager?`
      <td>${escapeHtml(s.username||'â€”')}</td>
      <td>${s.residency_status==='da_cham_dut'?pill('da_tra_phong'):'Äang á»Ÿ'}</td>
      <td>
        <button class="btn-sm" onclick="editStudent(${Number(s.id)})">Sá»­a</button>
        ${s.residency_status==='da_cham_dut'
          ?'<span class="small">ÄÃ£ káº¿t thÃºc</span>'
          :`<button class="btn-sm danger" onclick="deleteStudent(${Number(s.id)})">XÃ³a</button>`}
      </td>`:''}
  </tr>`).join('');

  $('#content').innerHTML=intro('Danh sÃ¡ch sinh viÃªn','Tra cá»©u, chá»‰nh sá»­a vÃ  quáº£n lÃ½ tráº¡ng thÃ¡i há»“ sÆ¡ sinh viÃªn.',action)+
    panel('Há»“ sÆ¡ sinh viÃªn',table(headers,body));
}

function escapeHtml(value) {
  return String(value??'').replace(/[&<>"']/g, ch=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[ch]));
}

// Chá»‰nh sá»­a sinh viÃªn
window.editStudent=async(id)=>{
  try {
    const rows=await api('/manager/students');
    const s=rows.find(x=>Number(x.id)===Number(id));

    if(!s) {
      toast('KhÃ´ng tÃ¬m tháº¥y sinh viÃªn.');
      return;
    }

    const studentCode=prompt('MÃ£ sinh viÃªn:',s.student_code);
    if(studentCode===null)return;

    const fullName=prompt('Há» vÃ  tÃªn:',s.full_name);
    if(fullName===null)return;

    const className=prompt('Lá»›p:',s.class_name||'');
    if(className===null)return;

    const faculty=prompt('Khoa:',s.faculty||'');
    if(faculty===null)return;

    const phone=prompt('Sá»‘ Ä‘iá»‡n thoáº¡i:',s.phone||'');
    if(phone===null)return;

    const email=prompt('Email:',s.email||'');
    if(email===null)return;

    const result=await api(`/manager/students/${id}`,{
      method:'PATCH',
      body:JSON.stringify({studentCode,fullName,className,faculty,phone,email})
    });

    toast(result.message||'ÄÃ£ cáº­p nháº­t sinh viÃªn.');
    await renderStudents();
  } catch(e) {
    toast(e.message);
  }
};
// XÃ³a sinh viÃªn theo hÃ¬nh thá»©c káº¿t thÃºc lÆ°u trÃº
// KhÃ´ng xÃ³a vÄ©nh viá»…n há»“ sÆ¡, hÃ³a Ä‘Æ¡n vÃ  cÃ´ng ná»£
window.deleteStudent=async(id)=>{
  const rows=await api('/manager/students').catch(e=>{
    toast(e.message);
    return [];
  });

  const student=rows.find(x=>Number(x.id)===Number(id));
  if(!student)return;

  if(!confirm(
    `XÃ¡c nháº­n káº¿t thÃºc lÆ°u trÃº vÃ  vÃ´ hiá»‡u hÃ³a tÃ i khoáº£n cá»§a ${student.full_name} (${student.student_code})? Há»“ sÆ¡, hÃ³a Ä‘Æ¡n vÃ  cÃ´ng ná»£ sáº½ Ä‘Æ°á»£c giá»¯ láº¡i.`
  ))return;

  try {
    const result=await api(`/manager/students/${id}`,{
      method:'DELETE'
    });

    toast(result.message||'ÄÃ£ vÃ´ hiá»‡u hÃ³a sinh viÃªn.');
    await renderStudents();
  } catch(e) {
    toast(e.message);
  }
};

// ThÃªm sinh viÃªn
window.studentForm=async()=>{
  const studentCode=prompt('MÃ£ sinh viÃªn:');
  if(!studentCode)return;

  const fullName=prompt('Há» tÃªn:');
  if(!fullName)return;

  const username=prompt('TÃªn Ä‘Äƒng nháº­p sinh viÃªn:');
  if(!username)return;

  const password=prompt('Máº­t kháº©u ban Ä‘áº§u (Ã­t nháº¥t 8 kÃ½ tá»±):');
  if(!password)return;

  const className=prompt('Lá»›p:')||'';
  const faculty=prompt('Khoa:')||'';
  const phone=prompt('Sá»‘ Ä‘iá»‡n thoáº¡i:')||'';
  const email=prompt('Email:')||'';

  try {
    const r=await api('/manager/students',{
      method:'POST',
      body:JSON.stringify({
        studentCode,
        fullName,
        username,
        password,
        className,
        faculty,
        phone,
        email
      })
    });

    toast(r.message);
    renderStudents();
  } catch(e) {
    toast(e.message);
  }
};

// Quáº£n lÃ½ phÃ²ng
async function renderManagerRooms() {
  const [rooms,areas]=await Promise.all([
    api('/manager/rooms'),
    api('/rooms/available')
  ]);

  $('#content').innerHTML=
    intro(
      state.user.role==='ban_giam_hieu'?'Thá»‘ng kÃª phÃ²ng':'Quáº£n lÃ½ phÃ²ng',
      'Theo dÃµi sá»©c chá»©a vÃ  tÃ¬nh tráº¡ng sá»­ dá»¥ng.',
      state.user.role==='quan_ly'
        ?'<button class="btn primary" onclick="roomForm()">+ Táº¡o phÃ²ng</button>'
        :''
    )+
    panel('Danh sÃ¡ch phÃ²ng',table(
      ['PhÃ²ng','Khu','Loáº¡i','Sá»©c chá»©a','Äang á»Ÿ','GiÃ¡/thÃ¡ng','TÃ¬nh tráº¡ng'],
      rooms.map(r=>`<tr>
        <td><b>${r.room_code}</b></td>
        <td>${r.area_name}</td>
        <td>${r.room_type}</td>
        <td>${r.capacity}</td>
        <td>${r.occupied}</td>
        <td>${money(r.monthly_price)}</td>
        <td>${pill(r.status)}</td>
      </tr>`).join('')
    ));
}

// Táº¡o khu vÃ  phÃ²ng
window.roomForm=async()=>{
  try {
    let areas=await api('/manager/areas');

    const createArea=confirm(
      'Báº¡n cÃ³ muá»‘n táº¡o khu má»›i (vÃ­ dá»¥ Khu B, Khu C) trÆ°á»›c khi táº¡o phÃ²ng khÃ´ng?'
    );

    if(createArea) {
      const areaCode=prompt('MÃ£ khu (vÃ­ dá»¥ KHU-B):');
      if(!areaCode)return;

      const name=prompt('TÃªn khu (vÃ­ dá»¥ Khu B):');
      if(!name)return;

      const address=prompt('Äá»‹a chá»‰ khu (khÃ´ng báº¯t buá»™c):')||'';

      await api('/manager/areas',{
        method:'POST',
        body:JSON.stringify({areaCode,name,address})
      });

      areas=await api('/manager/areas');
    }

    if(!areas.length) {
      toast('HÃ£y táº¡o Ã­t nháº¥t má»™t khu trÆ°á»›c.');
      return;
    }

    const choices=areas.map((a,i)=>
      `${i+1}. ${a.area_code} - ${a.name} (ID ${a.id})`
    ).join('\n');

    const choice=prompt(
      'Chá»n khu báº±ng sá»‘ thá»© tá»±:\n'+choices,
      '1'
    );

    if(!choice)return;

    const selected=areas[Number(choice)-1];

    if(!selected) {
      toast('Sá»‘ thá»© tá»± khu khÃ´ng há»£p lá»‡.');
      return;
    }

    const roomCode=prompt('MÃ£ phÃ²ng (vÃ­ dá»¥ B101):');
    if(!roomCode)return;

    const roomType=prompt('Loáº¡i phÃ²ng:','PhÃ²ng thÆ°á»ng')||'PhÃ²ng thÆ°á»ng';

    const capacity=prompt('Sá»©c chá»©a:','4');
    if(!capacity)return;

    const monthlyPrice=prompt('GiÃ¡ phÃ²ng/thÃ¡ng (VNÄ):','500000');
    if(monthlyPrice===null)return;

    const r=await api('/manager/rooms',{
      method:'POST',
      body:JSON.stringify({
        roomCode,
        areaId:selected.id,
        roomType,
        capacity:Number(capacity),
        monthlyPrice:Number(monthlyPrice)
      })
    });

    toast(r.message);
    renderManagerRooms();

  } catch(e) {
    toast(e.message);
  }
};

// Quáº£n lÃ½ tÃ i sáº£n
async function renderAssets() {
  const rows=await api('/manager/assets');

  $('#content').innerHTML=
    intro(
      'Quáº£n lÃ½ tÃ i sáº£n',
      'Theo dÃµi tÃ i sáº£n vÃ  tÃ¬nh tráº¡ng thiáº¿t bá»‹ trong kÃ½ tÃºc xÃ¡.',
      '<button class="btn primary" onclick="assetForm()">+ ThÃªm tÃ i sáº£n</button>'
    )+
    panel('Danh sÃ¡ch tÃ i sáº£n',table(
      ['MÃ£ tÃ i sáº£n','TÃªn tÃ i sáº£n','PhÃ²ng','Sá»‘ lÆ°á»£ng','TÃ¬nh tráº¡ng'],
      rows.map(a=>`<tr>
        <td>${a.asset_code}</td>
        <td>${a.name}</td>
        <td>${a.room_code||'ChÆ°a phÃ¢n phÃ²ng'}</td>
        <td>${a.quantity}</td>
        <td>${a.condition_note||'â€”'}</td>
      </tr>`).join('')
    ));
}

window.assetForm=async()=>{
  const assetCode=prompt('MÃ£ tÃ i sáº£n:');
  if(!assetCode)return;

  const name=prompt('TÃªn tÃ i sáº£n:');
  if(!name)return;

  const quantity=prompt('Sá»‘ lÆ°á»£ng:','1');
  const conditionNote=prompt('TÃ¬nh tráº¡ng:','Tá»‘t');

  try {
    const r=await api('/manager/assets',{
      method:'POST',
      body:JSON.stringify({
        assetCode,
        name,
        quantity:Number(quantity),
        conditionNote
      })
    });

    toast(r.message);
    renderAssets();
  } catch(e) {
    toast(e.message);
  }
};

// Thá»‘ng kÃª vÃ  bÃ¡o cÃ¡o
async function renderReports() {
  const d=await api('/board/reports');

  $('#content').innerHTML=
    intro(
      'Thá»‘ng kÃª vÃ  bÃ¡o cÃ¡o',
      'GiÃ¡m sÃ¡t tÃ¬nh hÃ¬nh sinh viÃªn, phÃ²ng á»Ÿ vÃ  bÃ¡o cÃ¡o thu phÃ­.'
    )+
    `<div class="stats">
      ${stat('Tá»•ng sinh viÃªn',d.students,'Sinh viÃªn trong há»‡ thá»‘ng')}
      ${stat('Tá»•ng phÃ²ng',d.rooms,`Sá»©c chá»©a ${d.capacity}`)}
      ${stat('Tá»· lá»‡ láº¥p Ä‘áº§y',d.occupancyRate+'%','Theo lÆ°á»£t á»Ÿ Ä‘Ã£ duyá»‡t')}
      ${stat('Doanh thu thá»±c thu',money(d.revenue),'Tá»•ng thanh toÃ¡n')}
    </div>`+
    `<div class="stats">
      ${stat('Tá»•ng Ä‘Ã£ láº­p',money(d.billed),'GiÃ¡ trá»‹ hÃ³a Ä‘Æ¡n')}
      ${stat('CÃ´ng ná»£ cÃ²n láº¡i',money(d.debt),'ChÆ°a thu Ä‘á»§')}
    </div>`+
    panel(
      'Doanh thu theo thÃ¡ng',
      `<div class="chart-bars">
        ${(d.monthly||[]).map(m=>`
          <div class="bar-col">
            <div class="bar-track">
              <div class="bar-fill" style="height:${Math.max(
                2,
                Number(m.revenue)/
                Math.max(1,...d.monthly.map(x=>Number(x.revenue)))*100
              )}%"></div>
            </div>
            <div class="bar-label">${m.month}</div>
            <div class="bar-value">${money(m.revenue)}</div>
          </div>
        `).join('')||'<div class="empty">ChÆ°a cÃ³ dá»¯ liá»‡u</div>'}
      </div>`
    )+
    panel(
      'TÃ¬nh tráº¡ng hÃ³a Ä‘Æ¡n',
      table(
        ['Tráº¡ng thÃ¡i','Sá»‘ hÃ³a Ä‘Æ¡n','Tá»•ng giÃ¡ trá»‹'],
        (d.invoiceStatus||[]).map(x=>`<tr>
          <td>${pill(x.status)}</td>
          <td>${x.count}</td>
          <td>${money(x.amount)}</td>
        </tr>`).join('')
      )
    );
}

// Khá»Ÿi táº¡o Ä‘Äƒng nháº­p vÃ  Ä‘Äƒng xuáº¥t
$('#loginForm').addEventListener('submit',login);
$('#logoutBtn').addEventListener('click',logout);

// Tá»± Ä‘á»™ng kiá»ƒm tra phiÃªn Ä‘Äƒng nháº­p
(async function init(){
  if(!state.token)return;

  try {
    state.user=await api('/auth/me');
    shell();
  } catch(e) {
    logout();
  }
})();
