# Deploy dự án KTX lên Railway

## 1. GitHub
Đẩy toàn bộ nội dung thư mục này lên repository GitHub (không đẩy `.env`, `node_modules` hoặc `.git`).

## 2. Railway services
Tạo một project gồm:
- Web service: Deploy từ repository GitHub này.
- MySQL service: thêm MySQL vào cùng Railway project.

Trong web service > Variables, tạo:
- `JWT_SECRET`: chuỗi ngẫu nhiên bí mật tối thiểu 32 ký tự.
- `DB_HOST`: `${{MySQL.MYSQLHOST}}`
- `DB_PORT`: `${{MySQL.MYSQLPORT}}`
- `DB_USER`: `${{MySQL.MYSQLUSER}}`
- `DB_PASSWORD`: `${{MySQL.MYSQLPASSWORD}}`
- `DB_NAME`: `${{MySQL.MYSQLDATABASE}}`

Nếu tên service database không phải `MySQL`, thay `MySQL` trong các biểu thức bằng đúng tên service Railway. Không cần đặt PORT thủ công; Railway tự cấp `PORT`, ứng dụng đã lắng nghe `0.0.0.0`.

Ứng dụng cũng đọc trực tiếp các biến `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE` nếu bạn đã map các biến đó vào web service.

## 3. Tạo cấu trúc database
Railway không tự chạy file SQL. Mở MySQL service bằng một MySQL client (hoặc Railway Database Connect), chọn database tương ứng rồi import `ql_ky_tuc_xa.sql` trong repository. Chỉ import một lần vào database mới/trống để tránh ảnh hưởng dữ liệu đang có.

## 4. Deploy và domain
Đợi web service deploy thành công. Vào Settings > Networking > Generate Domain.
Ứng dụng dùng `process.env.PORT`, vì vậy target port của domain phải khớp cổng mà Railway cấp/hiển thị cho service. Không cố định 8080 nếu service không lắng nghe cổng đó.

## 5. Kiểm tra
- `https://TEN-DOMAIN/health` trả `{"ok":true}` nếu web process đang chạy.
- `https://TEN-DOMAIN/api/health` trả `{"ok":true,"database":true}` nếu kết nối database thành công.

Nếu `/health` được nhưng `/api/health` lỗi, xem Variables kết nối MySQL và Railway Deploy Logs.

## 6. Tài khoản mẫu
File `scripts/seed.js` tạo tài khoản demo và dùng mật khẩu mẫu `Ktx@12345`. Chỉ chạy `npm run seed` sau khi import schema và chỉ khi bạn muốn tạo dữ liệu mẫu. Đổi mật khẩu ngay sau khi đăng nhập; không dùng tài khoản mẫu trên môi trường thật.

## Lưu ý bảo mật
Không commit `.env`, mật khẩu MySQL hoặc JWT secret lên GitHub. Nếu từng công khai thông tin bí mật, hãy xoay vòng/đổi chúng.
