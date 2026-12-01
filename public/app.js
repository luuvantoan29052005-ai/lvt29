const $ = (s) => document.querySelector(s);
const state = { token: localStorage.getItem('ktx_token'), user: null, page: 'home' };
const roleNames = { sinh_vien: 'Sinh viên', quan_ly: 'Ban quản lý', ban_giam_hieu: 'Ban giám hiệu' };
const navByRole = {
  sinh_vien: [['home','⌂','Tổng quan'],['rooms','▦','Đăng ký chỗ ở'],['profile','◎','Thông tin cá nhân'],['invoices','▤','Hóa đơn']],
  quan_ly: [['home','⌂','Tổng quan'],['registrations','⇄','Duyệt đơn đăng ký'],['students','♙','Quản lý sinh viên'],['rooms','▦','Quản lý phòng'],['invoices','▤','Quản lý thu phí'],['assets','▣','Tài sản']],
  ban_giam_hieu: [['home','⌂','Tổng quan'],['reports','▥','Thống kê, báo cáo'],['students','♙','Thống kê sinh viên'],['rooms','▦','Thống kê phòng'],['invoices','▤','Báo cáo thu phí']]
};
async function api(url, options={}) {
  const headers = { 'Content-Type':'application/json', ...(options.headers||{}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(`/api${url}`, { ...options, headers });
  const data = await res.json().catch(()=>({}));
  if (!res.ok) throw new Error(data.error || 'Có lỗi xảy ra.');
  return data;
}
function toast(msg) { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2600); }
function money(v) { return new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(Number(v||0)); }
function date(v) { return v ? new Date(v).toLocaleDateString('vi-VN') : '—'; }
function pill(status) {
  const labels={cho_duyet:'Chờ duyệt',da_duyet:'Đã duyệt',tu_choi:'Từ chối',da_tra_phong:'Đã trả phòng',chua_thanh_toan:'Chưa thanh toán',thanh_toan_mot_phan:'Thanh toán một phần',da_thanh_toan:'Đã thanh toán',con_cho:'Còn chỗ',da_day:'Đã đầy',bao_tri:'Bảo trì'};
  const cls=['da_duyet','da_thanh_toan','con_cho'].includes(status)?'green':['cho_duyet','thanh_toan_mot_phan'].includes(status)?'orange':['tu_choi','bao_tri'].includes(status)?'red':'blue';
  return `<span class="pill ${cls}">${labels[status]||status||'—'}</span>`;
}
function setPage(page) {
  state.page=page;
  const items=navByRole[state.user.role]||[];
  const current=items.find(x=>x[0]===page)||items[0];
  $('#pageTitle').textContent=current[2]; $('#pageCrumb').textContent=current[2];
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));
  renderPage().catch(e=>toast(e.message));
}
function shell() {
  $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden');
  $('#sideName').textContent=state.user.fullName; $('#sideRole').textContent=roleNames[state.user.role];
  $('#topName').textContent=state.user.fullName; $('#avatar').textContent=state.user.fullName.charAt(0);
  $('#nav').innerHTML=(navByRole[state.user.role]||[]).map(([p,icon,label],i)=>`<button class="nav-item ${i===0?'active':''}" data-page="${p}"><span class="nav-icon">${icon}</span>${label}</button>`).join('');
  $('#nav').onclick=e=>{const b=e.target.closest('[data-page]');if(b)setPage(b.dataset.page);};
  setPage('home');
}
async function login(event) {
  event.preventDefault(); $('#loginError').textContent='';
  const form=new FormData(event.target);
  try {
    const result=await api('/auth/login',{method:'POST',body:JSON.stringify({username:form.get('username'),password:form.get('password')})});
    state.token=result.token;state.user=result.user;localStorage.setItem('ktx_token',state.token);shell();
  } catch(e) { $('#loginError').textContent=e.message; }
}
function logout() { localStorage.removeItem('ktx_token');state.token=null;state.user=null;$('#appView').classList.add('hidden');$('#loginView').classList.remove('hidden');$('#loginForm').reset(); }
function intro(title,desc,action='') { return `<div class="page-intro"><div><h2>${title}</h2><p>${desc}</p></div>${action}</div>`; }
function stat(label,value,foot='') { return `<div class="stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`; }
function panel(title,body) { return `<div class="panel"><div class="panel-head"><h3>${title}</h3></div>${body}</div>`; }
function table(headers,rows) { return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan="10" class="empty">Chưa có dữ liệu</td></tr>'}</tbody></table></div>`; }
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
    $('#content').innerHTML=intro('Xin chào, '+state.user.fullName,'Theo dõi thông tin lưu trú và các khoản phí của bạn.')+
      `<div class="stats">${stat('Mã sinh viên',d.student?.student_code||'Chưa liên kết','Hồ sơ sinh viên')}${stat('Đơn đăng ký',d.registrations.length,'Tất cả trạng thái')}${stat('Hóa đơn',d.invoices.length,'Hóa đơn đã lập')}${stat('Phiếu phạt',d.fines.length,'Theo dõi vi phạm')}</div>`+
      panel('Đơn đăng ký gần đây',table(['Phòng','Khu','Ngày bắt đầu','Trạng thái'],d.registrations.slice(0,5).map(r=>`<tr><td>${r.room_code}</td><td>${r.area_name}</td><td>${date(r.requested_from)}</td><td>${pill(r.status)}</td></tr>`).join('')));
    return;
  }
  if(role==='ban_giam_hieu') {
    $('#content').innerHTML=intro('Tổng quan điều hành','Số liệu tổng hợp hoạt động ký túc xá.')+
      `<div class="stats">${stat('Tổng sinh viên',d.students,'Hồ sơ sinh viên')}${stat('Tổng phòng',d.rooms,`Sức chứa ${d.capacity}`)}${stat('Doanh thu',money(d.revenue),'Đã thu thực tế')}${stat('Công nợ',money(d.debt),'Còn phải thu')}</div>`+
      panel('Tình hình thu phí',`<div class="chart-bars">${(d.monthly||[]).slice().reverse().map(m=>`<div class="bar-col"><div class="bar-track"><div class="bar-fill" style="height:${Math.max(2,Number(m.revenue)/(Math.max(1,...d.monthly.map(x=>Number(x.revenue)))*1)*100)}%"></div></div><div class="bar-label">${m.month}</div></div>`).join('')||'<div class="empty">Chưa có dữ liệu thanh toán</div>'}</div>`);
    return;
  }
  $('#content').innerHTML=intro('Tổng quan quản lý','Theo dõi hoạt động và xử lý công việc trong ký túc xá.')+
    `<div class="stats">${stat('Sinh viên',d.students,'Tổng hồ sơ')}${stat('Phòng ở',d.rooms,`Sức chứa ${d.capacity}`)}${stat('Đơn chờ duyệt',d.pendingRegistrations,'Cần xử lý')}${stat('Công nợ',money(d.debt),'Tổng khoản còn phải thu')}</div>`+
    panel('Thu phí đã ghi nhận',`<div class="stat-value">${money(d.revenue)}</div><div class="stat-foot">Tổng tiền thanh toán đã ghi nhận trong hệ thống</div>`);
}
async function renderAvailableRooms() {
  const rooms=await api('/rooms/available');
  $('#content').innerHTML=intro('Đăng ký chỗ ở','Chọn phòng còn chỗ và gửi yêu cầu đến ban quản lý.')+
    panel('Phòng đang còn chỗ',table(['Phòng','Khu','Loại phòng','Sức chứa','Đang ở','Còn trống','Giá/tháng',''],rooms.map(r=>`<tr><td><b>${r.room_code}</b></td><td>${r.area_name}</td><td>${r.room_type}</td><td>${r.capacity}</td><td>${r.occupied}</td><td>${r.remaining}</td><td>${money(r.monthly_price)}</td><td><button class="btn-sm" onclick="openRegister(${r.id})">Đăng ký</button></td></tr>`).join('')));
}
window.openRegister=(id)=>{const from=prompt('Ngày bắt đầu ở (YYYY-MM-DD):');if(!from)return;const note=prompt('Ghi chú (không bắt buộc):')||'';api('/registrations',{method:'POST',body:JSON.stringify({roomId:id,requestedFrom:from,note})}).then(r=>{toast(r.message);setPage('home')}).catch(e=>toast(e.message));};
async function renderProfile() {
  const p=await api('/student/profile');
  $('#content').innerHTML=intro('Thông tin cá nhân','Thông tin hồ sơ sinh viên được liên kết với tài khoản đăng nhập.')+
    panel('Hồ sơ sinh viên',p?table(['Mã sinh viên','Họ và tên','Ngày sinh','Giới tính','Lớp','Khoa','Điện thoại','Email','Địa chỉ'],`<tr><td>${p.student_code}</td><td>${p.full_name}</td><td>${date(p.date_of_birth)}</td><td>${p.gender||'—'}</td><td>${p.class_name||'—'}</td><td>${p.faculty||'—'}</td><td>${p.phone||'—'}</td><td>${p.email||'—'}</td><td>${p.address||'—'}</td></tr>`):'<div class="empty">Tài khoản chưa được liên kết hồ sơ.</div>');
}
async function renderInvoices() {
  const rows=state.user.role==='sinh_vien'?await api('/student/invoices'):await api('/manager/invoices');
  $('#content').innerHTML=intro('Hóa đơn và thu phí','Theo dõi hóa đơn, khoản đã thu và số tiền còn phải thanh toán.',
    state.user.role==='quan_ly'?'<button class="btn primary" onclick="invoiceForm()">+ Tạo hóa đơn</button>':'')+
    panel('Danh sách hóa đơn',table(['Mã hóa đơn','Sinh viên','Kỳ','Tổng tiền','Đã thanh toán','Còn lại','Hạn thanh toán','Trạng thái',...(state.user.role==='quan_ly'?['Thao tác']:[])],rows.map(i=>{
      const remain=Number(i.total_amount)-Number(i.paid_amount||0);
      return `<tr><td>${i.invoice_code}</td><td>${i.full_name||'Của tôi'}</td><td>${i.billing_month}/${i.billing_year}</td><td>${money(i.total_amount)}</td><td>${money(i.paid_amount)}</td><td>${money(remain)}</td><td>${date(i.due_date)}</td><td>${pill(i.status)}</td>${state.user.role==='quan_ly'?`<td>${remain>0?`<button class="btn-sm success" onclick="recordPayment(${i.id},${remain})">Ghi nhận thu</button>`:''}</td>`:''}</tr>`;
    }).join('')));
}
window.invoiceForm=async()=>{
  const students=await api('/manager/students');
  const studentId=prompt('Nhập ID hồ sơ sinh viên (xem trong danh sách sinh viên):');if(!studentId)return;
  const month=prompt('Tháng lập hóa đơn (1-12):',new Date().getMonth()+1);const year=prompt('Năm:',new Date().getFullYear());
  const roomFee=prompt('Tiền phòng:', '500000');const electricityFee=prompt('Tiền điện:','0');const waterFee=prompt('Tiền nước:','0');const otherFee=prompt('Khoản khác:','0');const dueDate=prompt('Hạn thanh toán (YYYY-MM-DD):');
  if(!month||!year||!dueDate)return;
  try{const r=await api('/manager/invoices',{method:'POST',body:JSON.stringify({studentId:Number(studentId),month:Number(month),year:Number(year),roomFee:Number(roomFee),electricityFee:Number(electricityFee),waterFee:Number(waterFee),otherFee:Number(otherFee),dueDate})});toast(r.message);renderInvoices()}catch(e){toast(e.message)}
};
window.recordPayment=async(id,remaining)=>{const amount=prompt('Nhập số tiền nhận (còn '+money(remaining)+'):',String(remaining));if(!amount)return;const method=prompt('Phương thức: tien_mat / chuyen_khoan / khac','tien_mat');try{const r=await api(`/manager/invoices/${id}/payments`,{method:'POST',body:JSON.stringify({amount:Number(amount),method})});toast(r.message);renderInvoices()}catch(e){toast(e.message)}};
async function renderRegistrations() {
  const rows=await api('/manager/registrations');
  $('#content').innerHTML=intro('Duyệt đơn đăng ký','Kiểm tra yêu cầu chỗ ở và xác nhận kết quả.')+
    panel('Các đơn đăng ký',table(['Sinh viên','Mã SV','Phòng','Khu','Từ ngày','Đến ngày','Ghi chú','Trạng thái','Thao tác'],rows.map(r=>`<tr><td>${r.full_name}</td><td>${r.student_code}</td><td>${r.room_code}</td><td>${r.area_name}</td><td>${date(r.requested_from)}</td><td>${date(r.requested_to)}</td><td>${r.note||'—'}</td><td>${pill(r.status)}</td><td>${r.status==='cho_duyet'?`<button class="btn-sm success" onclick="decide(${r.id},'da_duyet')">Duyệt</button><button class="btn-sm danger" onclick="decide(${r.id},'tu_choi')">Từ chối</button>`:r.status==='da_duyet'?`<button class="btn-sm" onclick="checkout(${r.id})">Xác nhận trả phòng</button>`:''}</td></tr>`).join('')));
}
window.decide=async(id,decision)=>{try{const r=await api(`/manager/registrations/${id}`,{method:'PATCH',body:JSON.stringify({decision})});toast(r.message);renderRegistrations()}catch(e){toast(e.message)}};
window.checkout=async(id)=>{if(!confirm('Xác nhận sinh viên đã trả phòng?'))return;try{const r=await api(`/manager/registrations/${id}/checkout`,{method:'POST'});toast(r.message);renderRegistrations()}catch(e){toast(e.message)}};
async function renderStudents() {
  const rows=await api(state.user.role==='ban_giam_hieu'?'/board/students':'/manager/students');
  const isManager=state.user.role==='quan_ly';
  const action=isManager?'<button class="btn primary" onclick="studentForm()">+ Thêm sinh viên</button>':'';
  $('#content').innerHTML=intro('Danh sách sinh viên','Tra cứu hồ sơ và thông tin sinh viên.',action)+
    panel('Hồ sơ sinh viên',table(['ID hồ sơ','Mã SV','Họ và tên','Lớp','Khoa','Điện thoại','Email',...(isManager?['Tài khoản','Thao tác']:[])],rows.map(s=>`<tr><td>${s.id||'—'}</td><td>${s.student_code}</td><td>${s.full_name}</td><td>${s.class_name||'—'}</td><td>${s.faculty||'—'}</td><td>${s.phone||'—'}</td><td>${s.email||'—'}</td>${isManager?`<td>${s.username||'—'}</td><td><button class="btn-sm danger" onclick="deleteStudent(${s.id},'${String(s.student_code).replace(/'/g,"\\'")}')">Xóa</button></td>`:''}</tr>`).join('')));
}
window.deleteStudent=async(id,studentCode)=>{
  if(!confirm(`Bạn có chắc muốn xóa sinh viên ${studentCode}?\\n\\nThao tác này sẽ xóa cả tài khoản đăng nhập, đơn đăng ký, hóa đơn, thanh toán và phiếu phạt liên quan. Không thể hoàn tác.`))return;
  try{
    const r=await api(`/manager/students/${id}`,{method:'DELETE'});
    toast(r.message);
    await renderStudents();
  }catch(e){toast(e.message)}
};
window.studentForm=async()=>{
  const studentCode=prompt('Mã sinh viên:');if(!studentCode)return;const fullName=prompt('Họ tên:');if(!fullName)return;
  const username=prompt('Tên đăng nhập sinh viên:');if(!username)return;const password=prompt('Mật khẩu ban đầu (ít nhất 8 ký tự):');if(!password)return;
  const className=prompt('Lớp:')||'';const faculty=prompt('Khoa:')||'';const phone=prompt('Số điện thoại:')||'';const email=prompt('Email:')||'';
  try{const r=await api('/manager/students',{method:'POST',body:JSON.stringify({studentCode,fullName,username,password,className,faculty,phone,email})});toast(r.message);renderStudents()}catch(e){toast(e.message)}
};
async function renderManagerRooms() {
  const rooms=await api('/manager/rooms');
  const actions=state.user.role==='quan_ly'
    ? '<button class="btn secondary" onclick="areaForm()">+ Thêm khu</button> <button class="btn primary" onclick="roomForm()">+ Tạo phòng</button>'
    : '';
  $('#content').innerHTML=intro(state.user.role==='ban_giam_hieu'?'Thống kê phòng':'Quản lý phòng','Theo dõi sức chứa và tình trạng sử dụng.',actions)+
    panel('Danh sách phòng',table(['Phòng','Khu','Loại','Sức chứa','Đang ở','Giá/tháng','Tình trạng'],rooms.map(r=>`<tr><td><b>${r.room_code}</b></td><td>${r.area_name}</td><td>${r.room_type}</td><td>${r.capacity}</td><td>${r.occupied}</td><td>${money(r.monthly_price)}</td><td>${pill(r.status)}</td></tr>`).join('')));
}
window.areaForm=async()=>{
  const areaCode=prompt('Mã khu (ví dụ KHU-B):');
  if(!areaCode)return;
  const name=prompt('Tên khu:');
  if(!name)return;
  const address=prompt('Địa chỉ khu (có thể để trống):')||'';
  try{
    const r=await api('/manager/areas',{method:'POST',body:JSON.stringify({areaCode:areaCode.trim(),name:name.trim(),address:address.trim()})});
    toast(r.message||'Đã thêm khu.');
    await renderManagerRooms();
  }catch(e){toast(e.message)}
};
window.roomForm=async()=>{
  let areas=await api('/manager/areas');
  if(!areas.length){const areaCode=prompt('Mã khu (ví dụ KHU-A):');if(!areaCode)return;const name=prompt('Tên khu:');if(!name)return;await api('/manager/areas',{method:'POST',body:JSON.stringify({areaCode,name})});areas=await api('/manager/areas');}
  const choices=areas.map(a=>`${a.id}: ${a.area_code} - ${a.name}`).join('\n');
  const areaId=prompt('Nhập ID khu muốn đặt phòng:\n'+choices,String(areas[0].id));if(!areaId)return;
  const roomCode=prompt('Mã phòng:');if(!roomCode)return;const capacity=prompt('Sức chứa:','4');const monthlyPrice=prompt('Giá phòng/tháng:','500000');
  try{const r=await api('/manager/rooms',{method:'POST',body:JSON.stringify({roomCode,areaId:Number(areaId),capacity:Number(capacity),monthlyPrice:Number(monthlyPrice)})});toast(r.message);renderManagerRooms()}catch(e){toast(e.message)}
};
async function renderAssets() {
  const rows=await api('/manager/assets');
  $('#content').innerHTML=intro('Quản lý tài sản','Theo dõi tài sản và tình trạng thiết bị trong ký túc xá.',
    '<button class="btn primary" onclick="assetForm()">+ Thêm tài sản</button>')+
    panel('Danh sách tài sản',table(['Mã tài sản','Tên tài sản','Phòng','Số lượng','Tình trạng'],rows.map(a=>`<tr><td>${a.asset_code}</td><td>${a.name}</td><td>${a.room_code||'Chưa phân phòng'}</td><td>${a.quantity}</td><td>${a.condition_note||'—'}</td></tr>`).join('')));
}
window.assetForm=async()=>{const assetCode=prompt('Mã tài sản:');if(!assetCode)return;const name=prompt('Tên tài sản:');if(!name)return;const quantity=prompt('Số lượng:','1');const conditionNote=prompt('Tình trạng:','Tốt');try{const r=await api('/manager/assets',{method:'POST',body:JSON.stringify({assetCode,name,quantity:Number(quantity),conditionNote})});toast(r.message);renderAssets()}catch(e){toast(e.message)}};
async function renderReports() {
  const d=await api('/board/reports');
  $('#content').innerHTML=intro('Thống kê và báo cáo','Giám sát tình hình sinh viên, phòng ở và báo cáo thu phí.')+
    `<div class="stats">${stat('Tổng sinh viên',d.students,'Sinh viên trong hệ thống')}${stat('Tổng phòng',d.rooms,`Sức chứa ${d.capacity}`)}${stat('Tỷ lệ lấp đầy',d.occupancyRate+'%','Theo lượt ở đã duyệt')}${stat('Doanh thu thực thu',money(d.revenue),'Tổng thanh toán')}</div>`+
    `<div class="stats">${stat('Tổng đã lập',money(d.billed),'Giá trị hóa đơn')}${stat('Công nợ còn lại',money(d.debt),'Chưa thu đủ')}</div>`+
    panel('Doanh thu theo tháng',`<div class="chart-bars">${(d.monthly||[]).map(m=>`<div class="bar-col"><div class="bar-track"><div class="bar-fill" style="height:${Math.max(2,Number(m.revenue)/(Math.max(1,...d.monthly.map(x=>Number(x.revenue)))*1)*100)}%"></div></div><div class="bar-label">${m.month}</div><div class="bar-value">${money(m.revenue)}</div></div>`).join('')||'<div class="empty">Chưa có dữ liệu</div>'}</div>`)+
    panel('Tình trạng hóa đơn',table(['Trạng thái','Số hóa đơn','Tổng giá trị'],(d.invoiceStatus||[]).map(x=>`<tr><td>${pill(x.status)}</td><td>${x.count}</td><td>${money(x.amount)}</td></tr>`).join('')));
}
$('#loginForm').addEventListener('submit',login);
$('#logoutBtn').addEventListener('click',logout);
(async function init(){
  if(!state.token)return;
  try{state.user=await api('/auth/me');shell();}catch{logout();}
})();
