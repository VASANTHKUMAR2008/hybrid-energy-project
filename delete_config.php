<?php
/**
 * HYBRID.GRID - Delete Sizing Configuration API
 * Securely deletes configuration row, verifying user authorization owner constraints
 */

session_start();

header('Content-Type: application/json');

// Check user authentication
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['status' => 'error', 'message' => 'Unauthorized. Please log in first.']);
    exit;
}

// Check POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Method not allowed. Use POST.']);
    exit;
}

require_once 'db_connect.php';

// Check DB connection
if ($pdo === null) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Database connection missing. Run setup_db.php first.']);
    exit;
}

// Get JSON input
$json = file_get_contents('php://input');
$data = json_decode($json, true);

if (!$data || empty($data['config_id'])) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid input. Sizing Config ID is required.']);
    exit;
}

$config_id = filter_var($data['config_id'], FILTER_VALIDATE_INT);
$user_id = $_SESSION['user_id'];

if ($config_id === false) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid configuration ID.']);
    exit;
}

try {
    // Delete only if config belongs to logged-in user (prevents cross-user deletions)
    $stmt = $pdo->prepare("DELETE FROM `saved_configurations` WHERE `id` = ? AND `user_id` = ?");
    $stmt->execute([$config_id, $user_id]);

    if ($stmt->rowCount() > 0) {
        echo json_encode([
            'status' => 'success',
            'message' => 'Configuration deleted successfully.'
        ]);
    } else {
        http_response_code(403);
        echo json_encode([
            'status' => 'error',
            'message' => 'Unauthorized or record does not exist.'
        ]);
    }

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database operation failed: ' . $e->getMessage()
    ]);
}
