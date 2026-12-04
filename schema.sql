CREATE DATABASE IF NOT EXISTS truyen_coi_am
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE truyen_coi_am;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  vip_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  order_code VARCHAR(40) NOT NULL UNIQUE,
  payment_code VARCHAR(40) NOT NULL UNIQUE,
  plan_code ENUM('vip_month','vip_year') NOT NULL,
  amount INT UNSIGNED NOT NULL,
  status ENUM('pending','paid','cancelled','expired','review') NOT NULL DEFAULT 'pending',
  paid_at DATETIME NULL,
  expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_orders_status_created (status, created_at),
  INDEX idx_orders_payment_code (payment_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sepay_transactions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sepay_id BIGINT NOT NULL UNIQUE,
  order_id BIGINT UNSIGNED NULL,
  transfer_type VARCHAR(10) NULL,
  transfer_amount BIGINT NULL,
  account_number VARCHAR(100) NULL,
  content TEXT NULL,
  reference_code VARCHAR(150) NULL,
  processing_status ENUM('matched','unmatched','amount_mismatch','ignored') NOT NULL,
  raw_payload JSON NOT NULL,
  received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sepay_order FOREIGN KEY (order_id) REFERENCES orders(id),
  INDEX idx_sepay_order (order_id)
) ENGINE=InnoDB;
