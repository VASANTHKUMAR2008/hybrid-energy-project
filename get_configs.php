<?php
/**
 * HYBRID.GRID - Fetch Sizing Configurations API
 * Retrieves the latest saved configs to show on the dashboard feed
 */

session_start();

header('Content-Type: application/json');

// Check if request is GET
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Method not allowed. Use GET.']);
    exit;
}

// Require active session to access any database records
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized. Please sign in to access records.']);
    exit;
}

require_once 'db_connect.php';

// If connection failed due to missing DB
if ($pdo === null) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database does not exist. Please run setup_db.php first to initialize.'
    ]);
    exit;
}

try {
    // Select top 10 configuration rows ordered by creation timestamp
    $stmt = $pdo->query("SELECT `id`, `username`, `location_profile`, `autonomy`, `solar_size`, `wind_size`, `battery_size`, `total_cost`, `payback_years`, `created_at` 
                         FROM `saved_configurations` 
                         ORDER BY `created_at` DESC 
                         LIMIT 10");
    
    $records = $stmt->fetchAll();

    echo json_encode([
        'status' => 'success',
        'data' => $records
    ]);

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database query failed: ' . $e->getMessage()
    ]);
}
