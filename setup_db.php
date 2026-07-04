<?php
/**
 * HYBRID.GRID - Database Initializer & Migration Tool
 * Automatically creates/updates the database schema including users table
 */

$host = '127.0.0.1';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';

header('Content-Type: text/html; charset=utf-8');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>HYBRID.GRID - Database Setup</title>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700&family=Inter:wght@400;500&display=swap" rel="stylesheet">
    <style>
        body {
            font-family: 'Inter', sans-serif;
            background-color: #0b0f19;
            color: #f3f4f6;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
            padding: 20px;
        }
        .setup-card {
            background: rgba(17, 24, 39, 0.6);
            backdrop-filter: blur(20px);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 20px;
            padding: 40px;
            max-width: 500px;
            width: 100%;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5);
            text-align: center;
        }
        h1 {
            font-family: 'Outfit', sans-serif;
            color: #fff;
            margin-bottom: 24px;
            font-size: 1.8rem;
        }
        .status-box {
            background: rgba(0, 0, 0, 0.2);
            border-radius: 10px;
            padding: 20px;
            text-align: left;
            margin-bottom: 30px;
            font-family: monospace;
            font-size: 0.9rem;
            line-height: 1.6;
            max-height: 250px;
            overflow-y: auto;
            border: 1px solid rgba(255, 255, 255, 0.03);
        }
        .success { color: #10b981; }
        .error { color: #ef4444; }
        .info { color: #22d3ee; }
        .btn {
            display: inline-block;
            padding: 12px 24px;
            background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
            color: #fff;
            text-decoration: none;
            border-radius: 10px;
            font-weight: 600;
            transition: all 0.2s ease;
            box-shadow: 0 4px 14px rgba(2, 132, 199, 0.3);
        }
        .btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(2, 132, 199, 0.45);
        }
    </style>
</head>
<body>
    <div class="setup-card">
        <h1>⚡ Database Configuration Setup</h1>
        
        <div class="status-box">
            <?php
            try {
                // Connect to MySQL server (without selecting db)
                $pdo = new PDO("mysql:host=$host;charset=$charset", $user, $pass, [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
                ]);
                echo "<span class='success'>✓ Connected to MySQL Server.</span><br>";

                // Create database if not exists
                $pdo->exec("CREATE DATABASE IF NOT EXISTS `hybrid_energy_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                echo "<span class='success'>✓ Database 'hybrid_energy_db' initialized.</span><br>";

                // Select the database
                $pdo->exec("USE `hybrid_energy_db`");

                // 1. Create users table
                $usersSql = "CREATE TABLE IF NOT EXISTS `users` (
                    `id` INT AUTO_INCREMENT PRIMARY KEY,
                    `username` VARCHAR(100) NOT NULL UNIQUE,
                    `email` VARCHAR(150) NOT NULL UNIQUE,
                    `password` VARCHAR(255) NOT NULL,
                    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
                
                $pdo->exec($usersSql);
                echo "<span class='success'>✓ Table 'users' initialized successfully.</span><br>";

                // 2. Create configurations table (base schema)
                $tableSql = "CREATE TABLE IF NOT EXISTS `saved_configurations` (
                    `id` INT AUTO_INCREMENT PRIMARY KEY,
                    `username` VARCHAR(100) NOT NULL,
                    `email` VARCHAR(150) NOT NULL,
                    `monthly_bill` DECIMAL(10, 2) NOT NULL,
                    `location_profile` VARCHAR(50) NOT NULL,
                    `autonomy` INT NOT NULL,
                    `solar_size` DECIMAL(5, 2) NOT NULL,
                    `wind_size` DECIMAL(5, 2) NOT NULL,
                    `battery_size` DECIMAL(5, 2) NOT NULL,
                    `total_cost` DECIMAL(12, 2) NOT NULL,
                    `payback_years` DECIMAL(4, 2) NOT NULL,
                    `co2_offset` DECIMAL(6, 2) NOT NULL,
                    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";

                $pdo->exec($tableSql);
                echo "<span class='success'>✓ Table 'saved_configurations' base initialized.</span><br>";

                // 3. Migration: Add user_id column and foreign key relation to saved_configurations
                $checkCol = $pdo->query("SHOW COLUMNS FROM `saved_configurations` LIKE 'user_id'");
                if ($checkCol->rowCount() == 0) {
                    $pdo->exec("ALTER TABLE `saved_configurations` 
                                ADD COLUMN `user_id` INT NULL DEFAULT NULL AFTER `id`,
                                ADD CONSTRAINT `fk_user_id` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL;");
                    echo "<span class='success'>✓ Migration: added 'user_id' relation keys.</span><br>";
                } else {
                    echo "<span class='info'>• Schema up to date: 'user_id' relation exists.</span><br>";
                }

                echo "<span class='info'>• Setup Complete. Auth + Dashboard tables active.</span>";

            } catch (\PDOException $e) {
                echo "<span class='error'>✗ Database setup failed: " . htmlspecialchars($e->getMessage()) . "</span>";
            }
            ?>
        </div>
        
        <a href="index.html" class="btn">Launch HYBRID.GRID Website</a>
    </div>
</body>
</html>
