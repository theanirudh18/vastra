-- ClothCycle Database Schema
-- Created for Donation, QR Scanning, Leaderboard & Impact Tracking

CREATE DATABASE IF NOT EXISTS clothcycle;
USE clothcycle;

-- ============================
-- USERS TABLE
-- ============================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    points INT DEFAULT 0,
    donations INT DEFAULT 0,
    token_version INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================
-- PASSWORD RESETS TABLE
-- ============================
CREATE TABLE IF NOT EXISTS password_resets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    used_at DATETIME DEFAULT NULL,
    request_ip VARCHAR(64) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_password_resets_user_created (user_id, created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================
-- BINS TABLE
-- ============================
CREATE TABLE bins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bin_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    type ENUM('men','women','kids','mixed') DEFAULT 'mixed',
    address VARCHAR(255),
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    capacity INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================
-- DONATIONS TABLE
-- ============================
CREATE TABLE donations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    bin_id INT NOT NULL,
    items INT NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    points_earned INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_donations_user_bin_created (user_id, bin_id, created_at),
    INDEX idx_donations_user_created (user_id, created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (bin_id) REFERENCES bins(id) ON DELETE CASCADE
);

-- ============================
-- SCAN LOGS TABLE
-- ============================
CREATE TABLE scans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    bin_id INT NULL,
    qr_code VARCHAR(255),
    success BOOLEAN DEFAULT TRUE,
    reason VARCHAR(100) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_scans_user_bin_created (user_id, bin_id, created_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (bin_id) REFERENCES bins(id) ON DELETE SET NULL
);

-- ============================
-- BADGES TABLE
-- ============================
CREATE TABLE badges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    badge_key VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    icon VARCHAR(16) NOT NULL DEFAULT '',
    min_kg DECIMAL(6,2) NOT NULL DEFAULT 0
);

-- ============================
-- USER-BADGES (MANY-TO-MANY)
-- ============================
CREATE TABLE user_badges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    badge_id INT NOT NULL,
    earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uniq_user_badge (user_id, badge_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
);

INSERT INTO bins (bin_code, name, type, address, latitude, longitude, capacity)
VALUES
('BIN01', 'AIT Campus', 'mixed', 'AGS Colony, Anand Nagar, Hebbal', 13.032639, 77.592472, 20),
('BIN02', 'Lakshmi Nivas', 'mixed', '4th Cross Road, CIL Layout', 13.037250, 77.599722, 20),
('BIN03', 'SSN Clermont', 'mixed', 'Outer Ring Rd, Opp. Nagawara', 13.041056, 77.609778, 20);

-- Insert default weight-based badges
INSERT INTO badges (badge_key, name, description, icon, min_kg) VALUES
('beginner',  'Beginner',    'Donated at least 1 kg of clothes',   '🟢', 1.00),
('helper',    'Helper',      'Donated at least 5 kg of clothes',   '🔵', 5.00),
('supporter', 'Supporter',   'Donated at least 10 kg of clothes',  '🟣', 10.00),
('hero',      'Hero',        'Donated at least 20 kg of clothes',  '🟡', 20.00),
('legend',    'Legend',      'Donated at least 50 kg of clothes',  '🔥', 50.00),
('super',     'Super Donor', 'Donated at least 100 kg of clothes', '👑', 100.00);

-- ============================
-- IMPACT TABLE
-- ============================
CREATE TABLE impact (
    id INT AUTO_INCREMENT PRIMARY KEY,
    total_kg DECIMAL(10,2) DEFAULT 0,
    families_helped INT DEFAULT 0,
    co2_saved_kg DECIMAL(10,2) DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Ensure one global row
INSERT INTO impact (total_kg, families_helped, co2_saved_kg)
VALUES (0,0,0);

-- ============================
-- PICKUP REQUESTS TABLE
-- ============================
CREATE TABLE pickup_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    address VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    estimated_kg DECIMAL(6,2) NOT NULL,
    preferred_date DATE NOT NULL,
    notes VARCHAR(500) DEFAULT NULL,
    status ENUM('pending','scheduled','completed','cancelled') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_pickups_user_created (user_id, created_at),
    INDEX idx_pickups_status_date (status, preferred_date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ============================
-- BADGE REWARDS CATALOG (DEMO)
-- ============================
CREATE TABLE IF NOT EXISTS badge_rewards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    badge_key VARCHAR(50) NOT NULL UNIQUE,
    brand_name VARCHAR(100) NOT NULL,
    offer_title VARCHAR(160) NOT NULL,
    description VARCHAR(255) NOT NULL DEFAULT '',
    terms VARCHAR(255) NOT NULL DEFAULT 'Demo, not redeemable.',
    is_demo BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO badge_rewards (badge_key, brand_name, offer_title, description, terms, is_demo) VALUES
('beginner',  'Demo Cafe',        '10% off any hot drink',               'Fictional sample reward for reaching the Beginner badge.',    'Demo, not redeemable.', TRUE),
('helper',    'Sample Threads',   '₹150 off a cotton tote bag',          'Fictional sample reward for reaching the Helper badge.',      'Demo, not redeemable.', TRUE),
('supporter', 'Demo Juice Bar',   'Free fresh juice with reusable cup',  'Fictional sample reward for reaching the Supporter badge.',   'Demo, not redeemable.', TRUE),
('hero',      'Example Footwear', '15% off canvas sneakers',             'Fictional sample reward for reaching the Hero badge.',        'Demo, not redeemable.', TRUE),
('legend',    'Sample Grocers',   '₹300 off eco home essentials',        'Fictional sample reward for reaching the Legend badge.',      'Demo, not redeemable.', TRUE),
('super',     'Demo Home Store',  '20% off an organic linen set',        'Fictional sample reward for reaching the Super Donor badge.', 'Demo, not redeemable.', TRUE);

-- ============================
-- USER REWARDS (ONE PER BADGE)
-- ============================
CREATE TABLE IF NOT EXISTS user_rewards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    badge_id INT NOT NULL,
    badge_key VARCHAR(50) NOT NULL,
    brand_name VARCHAR(100) NOT NULL,
    offer_title VARCHAR(160) NOT NULL,
    coupon_code VARCHAR(32) NOT NULL UNIQUE,
    is_demo BOOLEAN NOT NULL DEFAULT TRUE,
    claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uniq_user_badge_reward (user_id, badge_id),
    INDEX idx_user_rewards_user_claimed (user_id, claimed_at),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
);
