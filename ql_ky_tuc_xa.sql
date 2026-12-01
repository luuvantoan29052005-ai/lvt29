CREATE DATABASE IF NOT EXISTS ql_ky_tuc_xa_moi
CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE ql_ky_tuc_xa_moi;

CREATE TABLE IF NOT EXISTS tai_khoan (
    ma_tai_khoan BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_dang_nhap VARCHAR(50) NOT NULL UNIQUE,
    mat_khau_ma_hoa VARCHAR(255) NOT NULL,
    ho_ten VARCHAR(120) NOT NULL,
    vai_tro ENUM('sinh_vien','quan_ly','ban_giam_hieu') NOT NULL,
    ma_sinh_vien VARCHAR(20) NULL UNIQUE,
    trang_thai TINYINT(1) NOT NULL DEFAULT 1,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS khu (
    ma_khu BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_khu_vuc VARCHAR(20) NOT NULL UNIQUE,
    ten_khu VARCHAR(100) NOT NULL,
    dia_chi VARCHAR(255) NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS phong (
    ma_phong BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_phong_ky_tuc VARCHAR(20) NOT NULL UNIQUE,
    ma_khu BIGINT UNSIGNED NOT NULL,
    loai_phong VARCHAR(50) NOT NULL DEFAULT 'Thuong',
    suc_chua INT UNSIGNED NOT NULL,
    gia_phong_hang_thang DECIMAL(12,2) NOT NULL DEFAULT 0,
    trang_thai ENUM('con_cho','da_day','bao_tri') NOT NULL DEFAULT 'con_cho',
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_phong_khu
        FOREIGN KEY (ma_khu) REFERENCES khu(ma_khu),
    CONSTRAINT kiem_tra_suc_chua CHECK (suc_chua > 0),
    CONSTRAINT kiem_tra_gia_phong CHECK (gia_phong_hang_thang >= 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sinh_vien (
    ma_sinh_vien BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_so_sinh_vien VARCHAR(20) NOT NULL UNIQUE,
    ho_ten VARCHAR(120) NOT NULL,
    ngay_sinh DATE NULL,
    gioi_tinh ENUM('Nam','Nu','Khac') NULL,
    ten_lop VARCHAR(50) NULL,
    khoa VARCHAR(100) NULL,
    so_dien_thoai VARCHAR(20) NULL,
    email VARCHAR(120) NULL,
    dia_chi VARCHAR(255) NULL,
    ma_tai_khoan BIGINT UNSIGNED NULL UNIQUE,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_sinh_vien_tai_khoan
        FOREIGN KEY (ma_tai_khoan)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS dang_ky (
    ma_dang_ky BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_sinh_vien BIGINT UNSIGNED NOT NULL,
    ma_phong BIGINT UNSIGNED NOT NULL,
    ngay_bat_dau DATE NOT NULL,
    ngay_ket_thuc DATE NULL,
    ghi_chu VARCHAR(500) NULL,
    trang_thai ENUM('cho_duyet','da_duyet','tu_choi','da_tra_phong')
        NOT NULL DEFAULT 'cho_duyet',
    nguoi_duyet BIGINT UNSIGNED NULL,
    ngay_duyet DATETIME NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_dang_ky_sinh_vien
        FOREIGN KEY (ma_sinh_vien) REFERENCES sinh_vien(ma_sinh_vien),
    CONSTRAINT khoa_ngoai_dang_ky_phong
        FOREIGN KEY (ma_phong) REFERENCES phong(ma_phong),
    CONSTRAINT khoa_ngoai_dang_ky_nguoi_duyet
        FOREIGN KEY (nguoi_duyet)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS hoa_don (
    ma_hoa_don BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_hoa_don_ky_tuc VARCHAR(30) NOT NULL UNIQUE,
    ma_sinh_vien BIGINT UNSIGNED NOT NULL,
    thang_thanh_toan TINYINT UNSIGNED NOT NULL,
    nam_thanh_toan SMALLINT UNSIGNED NOT NULL,
    tien_phong DECIMAL(12,2) NOT NULL DEFAULT 0,
    tien_dien DECIMAL(12,2) NOT NULL DEFAULT 0,
    tien_nuoc DECIMAL(12,2) NOT NULL DEFAULT 0,
    chi_phi_khac DECIMAL(12,2) NOT NULL DEFAULT 0,
    tong_tien DECIMAL(12,2) NOT NULL DEFAULT 0,
    han_thanh_toan DATE NOT NULL,
    trang_thai ENUM('chua_thanh_toan','thanh_toan_mot_phan','da_thanh_toan')
        NOT NULL DEFAULT 'chua_thanh_toan',
    nguoi_tao BIGINT UNSIGNED NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_hoa_don_sinh_vien
        FOREIGN KEY (ma_sinh_vien) REFERENCES sinh_vien(ma_sinh_vien),
    CONSTRAINT khoa_ngoai_hoa_don_nguoi_tao
        FOREIGN KEY (nguoi_tao)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL,
    CONSTRAINT duy_nhat_hoa_don_theo_ky
        UNIQUE(ma_sinh_vien, thang_thanh_toan, nam_thanh_toan)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS thanh_toan (
    ma_thanh_toan BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_hoa_don BIGINT UNSIGNED NOT NULL,
    so_tien DECIMAL(12,2) NOT NULL,
    phuong_thuc ENUM('tien_mat','chuyen_khoan','khac')
        NOT NULL DEFAULT 'tien_mat',
    ngay_thanh_toan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    nguoi_ghi_nhan BIGINT UNSIGNED NULL,
    ghi_chu VARCHAR(500) NULL,
    CONSTRAINT khoa_ngoai_thanh_toan_hoa_don
        FOREIGN KEY (ma_hoa_don) REFERENCES hoa_don(ma_hoa_don),
    CONSTRAINT khoa_ngoai_thanh_toan_nguoi_ghi_nhan
        FOREIGN KEY (nguoi_ghi_nhan)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL,
    CONSTRAINT kiem_tra_so_tien CHECK (so_tien > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tien_phat (
    ma_tien_phat BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_sinh_vien BIGINT UNSIGNED NOT NULL,
    ly_do VARCHAR(255) NOT NULL,
    so_tien DECIMAL(12,2) NOT NULL,
    trang_thai ENUM('chua_nop','da_nop') NOT NULL DEFAULT 'chua_nop',
    nguoi_tao BIGINT UNSIGNED NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_tien_phat_sinh_vien
        FOREIGN KEY (ma_sinh_vien) REFERENCES sinh_vien(ma_sinh_vien),
    CONSTRAINT khoa_ngoai_tien_phat_nguoi_tao
        FOREIGN KEY (nguoi_tao)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tai_san (
    ma_tai_san BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_tai_san_ky_tuc VARCHAR(30) NOT NULL UNIQUE,
    ten_tai_san VARCHAR(120) NOT NULL,
    ma_phong BIGINT UNSIGNED NULL,
    so_luong INT UNSIGNED NOT NULL DEFAULT 1,
    tinh_trang VARCHAR(255) NULL,
    CONSTRAINT khoa_ngoai_tai_san_phong
        FOREIGN KEY (ma_phong) REFERENCES phong(ma_phong)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS nhat_ky_he_thong (
    ma_nhat_ky BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_tai_khoan BIGINT UNSIGNED NULL,
    hanh_dong VARCHAR(100) NOT NULL,
    chi_tiet TEXT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT khoa_ngoai_nhat_ky_tai_khoan
        FOREIGN KEY (ma_tai_khoan)
        REFERENCES tai_khoan(ma_tai_khoan)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE INDEX chi_muc_trang_thai_dang_ky
ON dang_ky(trang_thai);

CREATE INDEX chi_muc_ky_hoa_don
ON hoa_don(nam_thanh_toan, thang_thanh_toan);

CREATE INDEX chi_muc_trang_thai_hoa_don
ON hoa_don(trang_thai);

CREATE INDEX chi_muc_ngay_thanh_toan
ON thanh_toan(ngay_thanh_toan);
