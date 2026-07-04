-- ==========================================
-- HYBRID.GRID - Database Schema Export File
-- Copy and paste this code in your hosting's phpMyAdmin SQL tab
-- ==========================================

-- 1. Create Users Table
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Create Saved Configurations Table
CREATE TABLE IF NOT EXISTS `saved_configurations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT DEFAULT NULL,
  `username` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `location_profile` VARCHAR(50) NOT NULL,
  `autonomy` INT NOT NULL,
  `solar_size` DECIMAL(10,2) NOT NULL,
  `wind_size` DECIMAL(10,2) NOT NULL,
  `battery_size` DECIMAL(10,2) NOT NULL,
  `total_cost` DECIMAL(12,2) NOT NULL,
  `payback_years` DECIMAL(6,2) NOT NULL,
  `co2_offset` DECIMAL(8,2) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
