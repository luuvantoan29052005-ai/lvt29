require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET trong .env phải có ít nhất 32 ký tự.');
  process.exit(1);
}
const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
const roles = { student: 'sinh_vien', manager: 'quan_ly', board: 'ban_giam_hieu' };
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Vui lòng đăng nhập.' });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' }); }
}
function allow(...allowed) { return (req,res,next) => allowed.includes(req.user.role) ? next() : res.status(403).json({error:'Bạn không có quyền thực hiện chức năng này.'}); }
function asyncRoute(fn) { return (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next); }
async function audit(userId, action, details) {
  await pool.execute('INSERT INTO nhat_ky_he_thong(ma_tai_khoan,hanh_dong,chi_tiet) VALUES(?,?,?)',[userId,action,details||null]);
}

// Health check không phụ thuộc database để Railway xác nhận tiến trình web đã chạy.
app.get('/health', (req, res) => res.status(200).json({ ok: true }));
app.get('/api/health', asyncRoute(async(req,res)=>{
  await pool.query('SELECT 1');
  res.json({ ok: true, database: true });
}));
app.post('/api/auth/login', asyncRoute(async(req,res)=>{
  const {username,password}=req.body||{};
  if(!username||!password) return res.status(400).json({error:'Nhập tài khoản và mật khẩu.'});
  const [rows]=await pool.execute(`SELECT ma_tai_khoan AS id,ten_dang_nhap AS username,mat_khau_ma_hoa AS password_hash,ho_ten AS full_name,vai_tro AS role,ma_sinh_vien AS student_id,trang_thai AS is_active FROM tai_khoan WHERE ten_dang_nhap=? LIMIT 1`,[username.trim()]);
  const a=rows[0];
  if(!a||!a.is_active||!(await bcrypt.compare(password,a.password_hash))) return res.status(401).json({error:'Tài khoản hoặc mật khẩu không đúng.'});
  const token=jwt.sign({id:a.id,username:a.username,fullName:a.full_name,role:a.role,studentId:a.student_id},process.env.JWT_SECRET,{expiresIn:'8h'});
  res.json({token,user:{id:a.id,username:a.username,fullName:a.full_name,role:a.role,studentId:a.student_id}});
}));
app.get('/api/auth/me',auth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.execute(`SELECT ma_tai_khoan AS id,ten_dang_nhap AS username,ho_ten AS full_name,vai_tro AS role,ma_sinh_vien AS student_id FROM tai_khoan WHERE ma_tai_khoan=? AND trang_thai=1`,[req.user.id]);
  if(!rows.length)return res.status(401).json({error:'Tài khoản không còn hoạt động.'}); const a=rows[0];
  res.json({id:a.id,username:a.username,fullName:a.full_name,role:a.role,studentId:a.student_id});
}));

app.get('/api/dashboard',auth,asyncRoute(async(req,res)=>{
  if(req.user.role===roles.student){
    const [[s]]=await pool.execute(`SELECT ma_sinh_vien AS id,ma_so_sinh_vien AS student_code,ho_ten AS full_name FROM sinh_vien WHERE ma_tai_khoan=?`,[req.user.id]);
    if(!s)return res.json({student:null,registrations:[],invoices:[],fines:[]});
    const [registrations]=await pool.execute(`SELECT d.ma_dang_ky AS id,d.ngay_bat_dau AS requested_from,d.ngay_ket_thuc AS requested_to,d.trang_thai AS status,p.ma_phong_ky_tuc AS room_code,k.ten_khu AS area_name FROM dang_ky d JOIN phong p ON p.ma_phong=d.ma_phong JOIN khu k ON k.ma_khu=p.ma_khu WHERE d.ma_sinh_vien=? ORDER BY d.ngay_tao DESC`,[s.id]);
    const [invoices]=await pool.execute(`SELECT h.ma_hoa_don AS id,h.ma_hoa_don_ky_tuc AS invoice_code,h.thang_thanh_toan AS billing_month,h.nam_thanh_toan AS billing_year,h.tien_phong AS room_fee,h.tien_dien AS electricity_fee,h.tien_nuoc AS water_fee,h.chi_phi_khac AS other_fee,h.tong_tien AS total_amount,h.han_thanh_toan AS due_date,h.trang_thai AS status,COALESCE((SELECT SUM(t.so_tien) FROM thanh_toan t WHERE t.ma_hoa_don=h.ma_hoa_don),0) paid_amount FROM hoa_don h WHERE h.ma_sinh_vien=? ORDER BY h.nam_thanh_toan DESC,h.thang_thanh_toan DESC`,[s.id]);
    const [fines]=await pool.execute(`SELECT ma_tien_phat AS id,ma_sinh_vien AS student_id,ly_do AS reason,so_tien AS amount,trang_thai AS status,ngay_tao AS created_at FROM tien_phat WHERE ma_sinh_vien=? ORDER BY ngay_tao DESC`,[s.id]);
    return res.json({student:s,registrations,invoices,fines});
  }
  const [[students]]=await pool.query('SELECT COUNT(*) total FROM sinh_vien');
  const [[rooms]]=await pool.query('SELECT COUNT(*) total FROM phong');
  const [[capacity]]=await pool.query('SELECT COALESCE(SUM(suc_chua),0) total FROM phong WHERE trang_thai<>"bao_tri"');
  const [[occupied]]=await pool.query(`SELECT COUNT(DISTINCT ma_sinh_vien) total FROM dang_ky WHERE trang_thai='da_duyet'`);
  const [[billed]]=await pool.query('SELECT COALESCE(SUM(tong_tien),0) total FROM hoa_don');
  const [[revenue]]=await pool.query('SELECT COALESCE(SUM(so_tien),0) total FROM thanh_toan');
  const [[pending]]=await pool.query("SELECT COUNT(*) total FROM dang_ky WHERE trang_thai='cho_duyet'");
  const [monthly]=await pool.query(`SELECT DATE_FORMAT(ngay_thanh_toan,'%Y-%m') month,SUM(so_tien) revenue FROM thanh_toan GROUP BY DATE_FORMAT(ngay_thanh_toan,'%Y-%m') ORDER BY month DESC LIMIT 12`);
  const [[debt]]=await pool.query(`SELECT COALESCE(SUM(h.tong_tien-COALESCE(t.paid,0)),0) total FROM hoa_don h LEFT JOIN (SELECT ma_hoa_don,SUM(so_tien) paid FROM thanh_toan GROUP BY ma_hoa_don) t ON t.ma_hoa_don=h.ma_hoa_don`);
  res.json({students:students.total,rooms:rooms.total,capacity:capacity.total,occupied:occupied.total,pendingRegistrations:pending.total,billed:Number(billed.total),revenue:Number(revenue.total),debt:Number(debt.total),monthly});
}));

app.get('/api/student/profile',auth,allow(roles.student),asyncRoute(async(req,res)=>{
  const [rows]=await pool.execute(`SELECT ma_so_sinh_vien AS student_code,ho_ten AS full_name,ngay_sinh AS date_of_birth,gioi_tinh AS gender,ten_lop AS class_name,khoa AS faculty,so_dien_thoai AS phone,email,dia_chi AS address FROM sinh_vien WHERE ma_tai_khoan=?`,[req.user.id]); res.json(rows[0]||null);
}));
app.get('/api/rooms/available',auth,asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(`SELECT p.ma_phong AS id,p.ma_phong_ky_tuc AS room_code,p.loai_phong AS room_type,p.suc_chua AS capacity,p.gia_phong_hang_thang AS monthly_price,k.ten_khu AS area_name,(SELECT COUNT(*) FROM dang_ky d WHERE d.ma_phong=p.ma_phong AND d.trang_thai='da_duyet') occupied FROM phong p JOIN khu k ON k.ma_khu=p.ma_khu WHERE p.trang_thai='con_cho' ORDER BY k.ten_khu,p.ma_phong_ky_tuc`);
  res.json(rows.map(r=>({...r,remaining:Math.max(0,r.capacity-r.occupied)})).filter(r=>r.remaining>0));
}));
app.post('/api/registrations',auth,allow(roles.student),asyncRoute(async(req,res)=>{
  const {roomId,requestedFrom,requestedTo,note}=req.body||{}; if(!roomId||!requestedFrom)return res.status(400).json({error:'Chọn phòng và ngày bắt đầu ở.'});
  const [[s]]=await pool.execute('SELECT ma_sinh_vien AS id FROM sinh_vien WHERE ma_tai_khoan=?',[req.user.id]); if(!s)return res.status(400).json({error:'Tài khoản chưa được liên kết hồ sơ sinh viên.'});
  const [[active]]=await pool.execute("SELECT ma_dang_ky AS id FROM dang_ky WHERE ma_sinh_vien=? AND trang_thai IN ('cho_duyet','da_duyet') LIMIT 1",[s.id]); if(active)return res.status(409).json({error:'Bạn đã có đơn đang chờ duyệt hoặc lượt ở hiện tại.'});
  const [[room]]=await pool.execute(`SELECT p.ma_phong AS id,p.suc_chua AS capacity,p.trang_thai AS status,(SELECT COUNT(*) FROM dang_ky d WHERE d.ma_phong=p.ma_phong AND d.trang_thai='da_duyet') occupied FROM phong p WHERE p.ma_phong=?`,[roomId]);
  if(!room||room.status!=='con_cho'||room.occupied>=room.capacity)return res.status(409).json({error:'Phòng không còn chỗ trống.'});
  const [r]=await pool.execute('INSERT INTO dang_ky(ma_sinh_vien,ma_phong,ngay_bat_dau,ngay_ket_thuc,ghi_chu) VALUES(?,?,?,?,?)',[s.id,roomId,requestedFrom,requestedTo||null,note||null]); await audit(req.user.id,'Tạo đơn đăng ký',`registration_id=${r.insertId}`); res.status(201).json({message:'Đã gửi đơn đăng ký, vui lòng chờ quản lý xét duyệt.',id:r.insertId});
}));

app.get('/api/manager/students',auth,allow(roles.manager,roles.board),asyncRoute(async(req,res)=>{
  const [rows]=await pool.query(`SELECT s.ma_sinh_vien AS id,s.ma_so_sinh_vien AS student_code,s.ho_ten AS full_name,s.ngay_sinh AS date_of_birth,s.gioi_tinh AS gender,s.ten_lop AS class_name,s.khoa AS faculty,s.so_dien_thoai AS phone,s.email,s.dia_chi AS address,s.ma_tai_khoan AS account_id,a.ten_dang_nhap AS username FROM sinh_vien s LEFT JOIN tai_khoan a ON a.ma_tai_khoan=s.ma_tai_khoan ORDER BY s.ma_so_sinh_vien`); res.json(rows);
}));
app.post('/api/manager/students',auth,allow(roles.manager),asyncRoute(async(req,res)=>{
  const {studentCode,fullName,dateOfBirth,gender,className,faculty,phone,email,address,username,password}=req.body||{};
  if(!studentCode||!fullName||!username||!password||password.length<8)return res.status(400).json({error:'Mã SV, họ tên, tài khoản và mật khẩu (ít nhất 8 ký tự) là bắt buộc.'});
  const c=await pool.getConnection(); try{await c.beginTransaction(); const hash=await bcrypt.hash(password,12);
    const [a]=await c.execute(`INSERT INTO tai_khoan(ten_dang_nhap,mat_khau_ma_hoa,ho_ten,vai_tro,ma_sinh_vien) VALUES(?,?,?,'sinh_vien',?)`,[username,hash,fullName,studentCode]);
    await c.execute(`INSERT INTO sinh_vien(ma_so_sinh_vien,ho_ten,ngay_sinh,gioi_tinh,ten_lop,khoa,so_dien_thoai,email,dia_chi,ma_tai_khoan) VALUES(?,?,?,?,?,?,?,?,?,?)`,[studentCode,fullName,dateOfBirth||null,gender||null,className||null,faculty||null,phone||null,email||null,address||null,a.insertId]); await c.commit(); await audit(req.user.id,'Tạo hồ sơ sinh viên',studentCode); res.status(201).json({message:'Đã tạo hồ sơ và tài khoản sinh viên.'});
  }catch(e){await c.rollback();throw e;}finally{c.release();}
}));
app.delete('/api/manager/students/:id',auth,allow(roles.manager),asyncRoute(async(req,res)=>{
  const sid=Number(req.params.id); if(!Number.isInteger(sid)||sid<1)return res.status(400).json({error:'ID sinh viên không hợp lệ.'}); const c=await pool.getConnection(); let code;
  try{await c.beginTransaction(); const [[s]]=await c.execute('SELECT ma_sinh_vien AS id,ma_so_sinh_vien AS student_code,ma_tai_khoan AS account_id FROM sinh_vien WHERE ma_sinh_vien=? FOR UPDATE',[sid]); if(!s){await c.rollback();return res.status(404).json({error:'Không tìm thấy sinh viên.'});} code=s.student_code;
    await c.execute('DELETE FROM thanh_toan WHERE ma_hoa_don IN (SELECT ma_hoa_don FROM hoa_don WHERE ma_sinh_vien=?)',[sid]); await c.execute('DELETE FROM hoa_don WHERE ma_sinh_vien=?',[sid]); await c.execute('DELETE FROM tien_phat WHERE ma_sinh_vien=?',[sid]); await c.execute('DELETE FROM dang_ky WHERE ma_sinh_vien=?',[sid]); await c.execute('DELETE FROM sinh_vien WHERE ma_sinh_vien=?',[sid]); if(s.account_id)await c.execute('DELETE FROM tai_khoan WHERE ma_tai_khoan=?',[s.account_id]); await c.commit(); await audit(req.user.id,'Xóa hồ sơ sinh viên',code); res.json({message:`Đã xóa sinh viên ${code} và tài khoản cùng dữ liệu liên quan.`});
  }catch(e){await c.rollback();throw e;}finally{c.release();}
}));

app.get('/api/manager/rooms',auth,allow(roles.manager,roles.board),asyncRoute(async(req,res)=>{const [rows]=await pool.query(`SELECT p.ma_phong AS id,p.ma_phong_ky_tuc AS room_code,p.loai_phong AS room_type,p.suc_chua AS capacity,p.gia_phong_hang_thang AS monthly_price,p.trang_thai AS status,p.ma_khu AS area_id,k.ten_khu AS area_name,(SELECT COUNT(*) FROM dang_ky d WHERE d.ma_phong=p.ma_phong AND d.trang_thai='da_duyet') occupied FROM phong p JOIN khu k ON k.ma_khu=p.ma_khu ORDER BY k.ten_khu,p.ma_phong_ky_tuc`);res.json(rows);}));
app.get('/api/manager/areas',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const [rows]=await pool.query('SELECT ma_khu AS id,ma_khu_vuc AS area_code,ten_khu AS name,dia_chi AS address FROM khu ORDER BY ten_khu');res.json(rows);}));
app.post('/api/manager/areas',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {areaCode,name,address}=req.body||{};if(!areaCode||!name)return res.status(400).json({error:'Mã khu và tên khu là bắt buộc.'});await pool.execute('INSERT INTO khu(ma_khu_vuc,ten_khu,dia_chi) VALUES(?,?,?)',[areaCode,name,address||null]);res.status(201).json({message:'Đã tạo khu.'});}));
app.post('/api/manager/rooms',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {roomCode,areaId,roomType,capacity,monthlyPrice}=req.body||{};if(!roomCode||!areaId||!Number.isInteger(Number(capacity))||Number(capacity)<1||Number(monthlyPrice)<0)return res.status(400).json({error:'Vui lòng nhập mã phòng, khu, sức chứa và giá hợp lệ.'});await pool.execute('INSERT INTO phong(ma_phong_ky_tuc,ma_khu,loai_phong,suc_chua,gia_phong_hang_thang) VALUES(?,?,?,?,?)',[roomCode,areaId,roomType||'Thuong',Number(capacity),Number(monthlyPrice)]);await audit(req.user.id,'Tạo phòng',roomCode);res.status(201).json({message:'Đã tạo phòng.'});}));

app.get('/api/manager/registrations',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const [rows]=await pool.query(`SELECT d.ma_dang_ky AS id,d.ma_sinh_vien AS student_id,d.ma_phong AS room_id,d.ngay_bat_dau AS requested_from,d.ngay_ket_thuc AS requested_to,d.ghi_chu AS note,d.trang_thai AS status,d.nguoi_duyet AS reviewed_by,d.ngay_duyet AS reviewed_at,d.ngay_tao AS created_at,s.ma_so_sinh_vien AS student_code,s.ho_ten AS full_name,p.ma_phong_ky_tuc AS room_code,k.ten_khu AS area_name FROM dang_ky d JOIN sinh_vien s ON s.ma_sinh_vien=d.ma_sinh_vien JOIN phong p ON p.ma_phong=d.ma_phong JOIN khu k ON k.ma_khu=p.ma_khu ORDER BY FIELD(d.trang_thai,'cho_duyet','da_duyet','tu_choi','da_tra_phong'),d.ngay_tao DESC`);res.json(rows);}));
app.patch('/api/manager/registrations/:id',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {decision}=req.body||{};if(!['da_duyet','tu_choi'].includes(decision))return res.status(400).json({error:'Quyết định không hợp lệ.'});const c=await pool.getConnection();try{await c.beginTransaction();const [[d]]=await c.execute('SELECT * FROM dang_ky WHERE ma_dang_ky=? FOR UPDATE',[req.params.id]);if(!d||d.trang_thai!=='cho_duyet')throw new Error('Đơn không tồn tại hoặc đã được xử lý.');if(decision==='da_duyet'){const [[p]]=await c.execute(`SELECT p.*,(SELECT COUNT(*) FROM dang_ky x WHERE x.ma_phong=p.ma_phong AND x.trang_thai='da_duyet') occupied FROM phong p WHERE p.ma_phong=? FOR UPDATE`,[d.ma_phong]);if(!p||p.trang_thai==='bao_tri'||p.occupied>=p.suc_chua)throw new Error('Phòng đã đầy hoặc đang bảo trì.');await c.execute("UPDATE phong SET trang_thai=IF(? >= suc_chua,'da_day','con_cho') WHERE ma_phong=?",[p.occupied+1,p.ma_phong]);}await c.execute('UPDATE dang_ky SET trang_thai=?,nguoi_duyet=?,ngay_duyet=NOW() WHERE ma_dang_ky=?',[decision,req.user.id,d.ma_dang_ky]);await c.commit();await audit(req.user.id,decision==='da_duyet'?'Duyệt đơn đăng ký':'Từ chối đơn đăng ký',`registration_id=${d.ma_dang_ky}`);res.json({message:decision==='da_duyet'?'Đã duyệt đơn.':'Đã từ chối đơn.'});}catch(e){await c.rollback();res.status(400).json({error:e.message});}finally{c.release();}}));
app.post('/api/manager/registrations/:id/checkout',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const c=await pool.getConnection();try{await c.beginTransaction();const [[d]]=await c.execute('SELECT * FROM dang_ky WHERE ma_dang_ky=? FOR UPDATE',[req.params.id]);if(!d||d.trang_thai!=='da_duyet')throw new Error('Không tìm thấy lượt ở đang hoạt động.');await c.execute("UPDATE dang_ky SET trang_thai='da_tra_phong',ngay_ket_thuc=COALESCE(ngay_ket_thuc,CURDATE()) WHERE ma_dang_ky=?",[d.ma_dang_ky]);const [[p]]=await c.execute('SELECT * FROM phong WHERE ma_phong=? FOR UPDATE',[d.ma_phong]);const [[count]]=await c.execute("SELECT COUNT(*) total FROM dang_ky WHERE ma_phong=? AND trang_thai='da_duyet'",[p.ma_phong]);await c.execute('UPDATE phong SET trang_thai=IF(trang_thai="bao_tri","bao_tri",IF(? >= suc_chua,"da_day","con_cho")) WHERE ma_phong=?',[Number(count.total),p.ma_phong]);await c.commit();res.json({message:'Đã xác nhận trả phòng.'});}catch(e){await c.rollback();res.status(400).json({error:e.message});}finally{c.release();}}));

app.post('/api/manager/invoices',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {studentId,month,year,roomFee,electricityFee,waterFee,otherFee,dueDate}=req.body||{};const amounts=[roomFee,electricityFee,waterFee,otherFee].map(v=>Number(v||0));if(!studentId||!month||!year||!dueDate||amounts.some(v=>!Number.isFinite(v)||v<0))return res.status(400).json({error:'Thông tin hóa đơn chưa hợp lệ.'});const total=amounts.reduce((a,b)=>a+b,0);const code=`HD${year}${String(month).padStart(2,'0')}-${studentId}`;await pool.execute(`INSERT INTO hoa_don(ma_hoa_don_ky_tuc,ma_sinh_vien,thang_thanh_toan,nam_thanh_toan,tien_phong,tien_dien,tien_nuoc,chi_phi_khac,tong_tien,han_thanh_toan,nguoi_tao) VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[code,studentId,month,year,...amounts,total,dueDate,req.user.id]);await audit(req.user.id,'Tạo hóa đơn',code);res.status(201).json({message:'Đã tạo hóa đơn.',invoiceCode:code,total});}));
app.get('/api/manager/invoices',auth,allow(roles.manager,roles.board),asyncRoute(async(req,res)=>{const [rows]=await pool.query(`SELECT h.ma_hoa_don AS id,h.ma_hoa_don_ky_tuc AS invoice_code,h.ma_sinh_vien AS student_id,h.thang_thanh_toan AS billing_month,h.nam_thanh_toan AS billing_year,h.tien_phong AS room_fee,h.tien_dien AS electricity_fee,h.tien_nuoc AS water_fee,h.chi_phi_khac AS other_fee,h.tong_tien AS total_amount,h.han_thanh_toan AS due_date,h.trang_thai AS status,h.ngay_tao AS created_at,s.ma_so_sinh_vien AS student_code,s.ho_ten AS full_name,COALESCE((SELECT SUM(t.so_tien) FROM thanh_toan t WHERE t.ma_hoa_don=h.ma_hoa_don),0) paid_amount FROM hoa_don h JOIN sinh_vien s ON s.ma_sinh_vien=h.ma_sinh_vien ORDER BY h.nam_thanh_toan DESC,h.thang_thanh_toan DESC,h.ma_hoa_don DESC`);res.json(rows);}));
app.post('/api/manager/invoices/:id/payments',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {amount,method,note}=req.body||{};const value=Number(amount);if(!(value>0))return res.status(400).json({error:'Số tiền phải lớn hơn 0.'});const c=await pool.getConnection();try{await c.beginTransaction();const [[h]]=await c.execute('SELECT * FROM hoa_don WHERE ma_hoa_don=? FOR UPDATE',[req.params.id]);if(!h)throw new Error('Không tìm thấy hóa đơn.');const [[paidRow]]=await c.execute('SELECT COALESCE(SUM(so_tien),0) paid FROM thanh_toan WHERE ma_hoa_don=?',[h.ma_hoa_don]);const paid=Number(paidRow.paid);if(paid+value>Number(h.tong_tien))throw new Error('Số tiền vượt quá khoản còn phải thu.');await c.execute('INSERT INTO thanh_toan(ma_hoa_don,so_tien,phuong_thuc,nguoi_ghi_nhan,ghi_chu) VALUES(?,?,?,?,?)',[h.ma_hoa_don,value,method||'tien_mat',req.user.id,note||null]);const status=paid+value>=Number(h.tong_tien)?'da_thanh_toan':'thanh_toan_mot_phan';await c.execute('UPDATE hoa_don SET trang_thai=? WHERE ma_hoa_don=?',[status,h.ma_hoa_don]);await c.commit();res.json({message:'Đã ghi nhận thanh toán.'});}catch(e){await c.rollback();res.status(400).json({error:e.message});}finally{c.release();}}));
app.post('/api/manager/fines',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {studentId,reason,amount}=req.body||{};if(!studentId||!reason||!(Number(amount)>0))return res.status(400).json({error:'Thông tin phiếu phạt không hợp lệ.'});await pool.execute('INSERT INTO tien_phat(ma_sinh_vien,ly_do,so_tien,nguoi_tao) VALUES(?,?,?,?)',[studentId,reason,Number(amount),req.user.id]);res.status(201).json({message:'Đã lập phiếu phạt.'});}));
app.get('/api/manager/assets',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const [rows]=await pool.query(`SELECT a.ma_tai_san AS id,a.ma_tai_san_ky_tuc AS asset_code,a.ten_tai_san AS name,a.ma_phong AS room_id,a.so_luong AS quantity,a.tinh_trang AS condition_note,p.ma_phong_ky_tuc AS room_code FROM tai_san a LEFT JOIN phong p ON p.ma_phong=a.ma_phong ORDER BY a.ma_tai_san_ky_tuc`);res.json(rows);}));
app.post('/api/manager/assets',auth,allow(roles.manager),asyncRoute(async(req,res)=>{const {assetCode,name,roomId,quantity,conditionNote}=req.body||{};if(!assetCode||!name)return res.status(400).json({error:'Mã tài sản và tên tài sản là bắt buộc.'});await pool.execute('INSERT INTO tai_san(ma_tai_san_ky_tuc,ten_tai_san,ma_phong,so_luong,tinh_trang) VALUES(?,?,?,?,?)',[assetCode,name,roomId||null,Number(quantity||1),conditionNote||null]);res.status(201).json({message:'Đã thêm tài sản.'});}));
app.get('/api/student/invoices',auth,allow(roles.student),asyncRoute(async(req,res)=>{const [rows]=await pool.execute(`SELECT h.ma_hoa_don AS id,h.ma_hoa_don_ky_tuc AS invoice_code,h.thang_thanh_toan AS billing_month,h.nam_thanh_toan AS billing_year,h.tien_phong AS room_fee,h.tien_dien AS electricity_fee,h.tien_nuoc AS water_fee,h.chi_phi_khac AS other_fee,h.tong_tien AS total_amount,h.han_thanh_toan AS due_date,h.trang_thai AS status,COALESCE((SELECT SUM(t.so_tien) FROM thanh_toan t WHERE t.ma_hoa_don=h.ma_hoa_don),0) paid_amount FROM hoa_don h JOIN sinh_vien s ON s.ma_sinh_vien=h.ma_sinh_vien WHERE s.ma_tai_khoan=? ORDER BY h.nam_thanh_toan DESC,h.thang_thanh_toan DESC`,[req.user.id]);res.json(rows);}));
app.get('/api/board/reports',auth,allow(roles.board),asyncRoute(async(req,res)=>{const [[students]]=await pool.query('SELECT COUNT(*) total FROM sinh_vien');const [[rooms]]=await pool.query('SELECT COUNT(*) total FROM phong');const [[capacity]]=await pool.query('SELECT COALESCE(SUM(suc_chua),0) total FROM phong');const [[occupied]]=await pool.query("SELECT COUNT(*) total FROM dang_ky WHERE trang_thai='da_duyet'");const [[billed]]=await pool.query('SELECT COALESCE(SUM(tong_tien),0) total FROM hoa_don');const [[revenue]]=await pool.query('SELECT COALESCE(SUM(so_tien),0) total FROM thanh_toan');const [[debt]]=await pool.query(`SELECT COALESCE(SUM(h.tong_tien-COALESCE(t.paid,0)),0) total FROM hoa_don h LEFT JOIN (SELECT ma_hoa_don,SUM(so_tien) paid FROM thanh_toan GROUP BY ma_hoa_don) t ON t.ma_hoa_don=h.ma_hoa_don`);const [monthly]=await pool.query(`SELECT DATE_FORMAT(ngay_thanh_toan,'%Y-%m') month,SUM(so_tien) revenue FROM thanh_toan GROUP BY DATE_FORMAT(ngay_thanh_toan,'%Y-%m') ORDER BY month`);const [invoiceStatus]=await pool.query('SELECT trang_thai AS status,COUNT(*) count,SUM(tong_tien) amount FROM hoa_don GROUP BY trang_thai');res.json({students:students.total,rooms:rooms.total,capacity:capacity.total,occupied:occupied.total,billed:Number(billed.total),revenue:Number(revenue.total),debt:Number(debt.total),occupancyRate:capacity.total?Math.round(occupied.total/capacity.total*100):0,monthly,invoiceStatus});}));
app.get('/api/board/students',auth,allow(roles.board),asyncRoute(async(req,res)=>{const [rows]=await pool.query('SELECT ma_so_sinh_vien AS student_code,ho_ten AS full_name,ten_lop AS class_name,khoa AS faculty FROM sinh_vien ORDER BY ma_so_sinh_vien');res.json(rows);}));
app.get('/api/board/rooms',auth,allow(roles.board),asyncRoute(async(req,res)=>{const [rows]=await pool.query(`SELECT p.ma_phong_ky_tuc AS room_code,p.suc_chua AS capacity,p.trang_thai AS status,k.ten_khu AS area_name,(SELECT COUNT(*) FROM dang_ky d WHERE d.ma_phong=p.ma_phong AND d.trang_thai='da_duyet') occupied FROM phong p JOIN khu k ON k.ma_khu=p.ma_khu ORDER BY k.ten_khu,p.ma_phong_ky_tuc`);res.json(rows);}));

app.use((err,req,res,next)=>{
  console.error(err);
  if(err.code==='ER_DUP_ENTRY') return res.status(409).json({error:'Dữ liệu đã tồn tại (mã hoặc tài khoản bị trùng).'});
  if(err.code==='ER_NO_REFERENCED_ROW_2') return res.status(400).json({error:'Dữ liệu liên kết không tồn tại.'});
  res.status(500).json({error:'Lỗi máy chủ. Kiểm tra Railway Logs để biết chi tiết.'});
});

// API không tồn tại trả JSON 404, không trả nhầm giao diện HTML.
app.use('/api', (req,res) => res.status(404).json({ error: 'API endpoint không tồn tại.' }));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => {
  console.log(`Website KTX đang lắng nghe trên 0.0.0.0:${port}`);
});
