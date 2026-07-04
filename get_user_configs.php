<?php
/**
 * HYBRID.GRID - Fetch User Sizing Configurations API
 * Retrieves saved configs linked to the active user's session
 */

session_start();

header('Content-Type: application/json');

// Check user session auth
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized. Please log in first.']);
    exit;
}

// Check GET request
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Method not allowed. Use GET.']);
    exit;
}

require_once 'db_connect.php';

// Check DB connection
if ($pdo === null) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Database connection missing. Run setup_db.php first.']);
    exit;
}

$user_id = $_SESSION['user_id'];

try {
    // Select all configurations owned by this user
    $stmt = $pdo->prepare("SELECT `id`, `location_profile`, `autonomy`, `solar_size`, `wind_size`, `battery_size`, `total_cost`, `payback_years`, `co2_offset`, `created_at` 
                           FROM `saved_configurations` 
                           WHERE `user_id` = ? 
                           ORDER BY `created_at` DESC");
    $stmt->execute([$user_id]);
    $records = $stmt->fetchAll();

    echo json_encode([
        'status' => 'success',
        'data' => $records
    ]);

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Query failed: ' . $e->getMessage()
    ]);
}
