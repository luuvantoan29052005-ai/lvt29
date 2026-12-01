require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

async function main() {
  const conn = await pool.getConnection();
  try {
    const passwordHash = await bcrypt.hash('Ktx@12345', 12);
    await conn.beginTransaction();

    const [areaRows] = await conn.execute(
      'SELECT ma_khu FROM khu WHERE ma_khu_vuc=?', ['KHU-A']
    );
    let areaId = areaRows[0]?.ma_khu;
    if (!areaId) {
      const [r] = await conn.execute(
        'INSERT INTO khu(ma_khu_vuc,ten_khu,dia_chi) VALUES(?,?,?)',
        ['KHU-A', 'Khu A', 'Ký túc xá']
      );
      areaId = r.insertId;
    }

    const [roomRows] = await conn.execute(
      'SELECT ma_phong FROM phong WHERE ma_phong_ky_tuc=?', ['A101']
    );
    if (!roomRows.length) {
      await conn.execute(
        'INSERT INTO phong(ma_phong_ky_tuc,ma_khu,loai_phong,suc_chua,gia_phong_hang_thang) VALUES(?,?,?,?,?)',
        ['A101', areaId, 'Phong thuong', 4, 500000]
      );
    }

    const demoAccounts = [
      ['quanly', 'Ban quản lý KTX', 'quan_ly'],
      ['bangiamhieu', 'Ban giám hiệu', 'ban_giam_hieu']
    ];
    for (const [username, fullName, role] of demoAccounts) {
      await conn.execute(
        `INSERT INTO tai_khoan(ten_dang_nhap,mat_khau_ma_hoa,ho_ten,vai_tro)
         VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE ho_ten=VALUES(ho_ten), vai_tro=VALUES(vai_tro)`,
        [username, passwordHash, fullName, role]
      );
    }

    const [existingStudent] = await conn.execute(
      'SELECT ma_sinh_vien FROM sinh_vien WHERE ma_so_sinh_vien=?', ['SV0001']
    );
    if (!existingStudent.length) {
      const [acc] = await conn.execute(
        `INSERT INTO tai_khoan(ten_dang_nhap,mat_khau_ma_hoa,ho_ten,vai_tro,ma_sinh_vien)
         VALUES(?,?,?,?,?)`,
        ['sinhvien01', passwordHash, 'Nguyễn Văn An', 'sinh_vien', 'SV0001']
      );
      await conn.execute(
        `INSERT INTO sinh_vien(ma_so_sinh_vien,ho_ten,ten_lop,khoa,so_dien_thoai,email,ma_tai_khoan)
         VALUES(?,?,?,?,?,?,?)`,
        ['SV0001', 'Nguyễn Văn An', 'CNTT K17', 'Công nghệ thông tin',
         '0900000001', 'sv0001@example.com', acc.insertId]
      );
    }

    await conn.commit();
    console.log('Đã tạo dữ liệu mẫu.');
    console.log('Quản lý: quanly / Ktx@12345');
    console.log('Ban giám hiệu: bangiamhieu / Ktx@12345');
    console.log('Sinh viên: sinhvien01 / Ktx@12345');
    console.log('Hãy đổi mật khẩu mẫu sau lần đăng nhập đầu tiên.');
  } catch (e) {
    await conn.rollback();
    console.error(e);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}
main();
