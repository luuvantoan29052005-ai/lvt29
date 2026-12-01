const mysql = require('mysql2/promise');

// Railway MySQL cung cấp MYSQLHOST/MYSQLPORT/MYSQLUSER/MYSQLPASSWORD/MYSQLDATABASE.
// Có thể dùng DB_* nếu đã tạo các biến tham chiếu trong service ứng dụng.
const pool = mysql.createPool({
  host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
  password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'ql_ky_tuc_xa_moi',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  decimalNumbers: true,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
  allowPublicKeyRetrieval: true,
});

module.exports = pool;
