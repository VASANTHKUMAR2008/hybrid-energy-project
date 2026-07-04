<?php
/**
 * HYBRID.GRID - Save Sizing Configuration API
 * Receives JSON data and inserts sizing results into MySQL
 */

session_start();

header('Content-Type: application/json');

// Check if request is POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Method not allowed. Use POST.']);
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

// Get user ID from session if logged in
$user_id = isset($_SESSION['user_id']) ? $_SESSION['user_id'] : null;

// Get JSON input
$json = file_get_contents('php://input');
$data = json_decode($json, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid JSON input.']);
    exit;
}

// Validate required fields
$requiredFields = [
    'username', 'email', 'monthly_bill', 'location_profile', 'autonomy',
    'solar_size', 'wind_size', 'battery_size', 'total_cost', 'payback_years', 'co2_offset'
];

foreach ($requiredFields as $field) {
    if (!isset($data[$field]) || $data[$field] === '') {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => "Missing required field: $field"]);
        exit;
    }
}

// Sanitization & Validation
$username = filter_var($data['username'], FILTER_SANITIZE_SPECIAL_CHARS);
$email = filter_var($data['email'], FILTER_VALIDATE_EMAIL);
$monthly_bill = filter_var($data['monthly_bill'], FILTER_VALIDATE_FLOAT);
$location_profile = filter_var($data['location_profile'], FILTER_SANITIZE_SPECIAL_CHARS);
$autonomy = filter_var($data['autonomy'], FILTER_VALIDATE_INT);
$solar_size = filter_var($data['solar_size'], FILTER_VALIDATE_FLOAT);
$wind_size = filter_var($data['wind_size'], FILTER_VALIDATE_FLOAT);
$battery_size = filter_var($data['battery_size'], FILTER_VALIDATE_FLOAT);
$total_cost = filter_var($data['total_cost'], FILTER_VALIDATE_FLOAT);
$payback_years = filter_var($data['payback_years'], FILTER_VALIDATE_FLOAT);
$co2_offset = filter_var($data['co2_offset'], FILTER_VALIDATE_FLOAT);

if ($email === false) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid email address format.']);
    exit;
}

if ($monthly_bill === false || $solar_size === false || $wind_size === false || $battery_size === false || $total_cost === false || $payback_years === false || $co2_offset === false) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid numerical values provided.']);
    exit;
}

// Database Insert using prepared statement to prevent SQL Injection
try {
    $sql = "INSERT INTO `saved_configurations` (
                `user_id`, `username`, `email`, `monthly_bill`, `location_profile`, `autonomy`, 
                `solar_size`, `wind_size`, `battery_size`, `total_cost`, `payback_years`, `co2_offset`
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        $user_id,
        $username,
        $email,
        $monthly_bill,
        $location_profile,
        $autonomy,
        $solar_size,
        $wind_size,
        $battery_size,
        $total_cost,
        $payback_years,
        $co2_offset
    ]);

    echo json_encode([
        'status' => 'success',
        'message' => 'Microgrid configuration saved successfully!'
    ]);

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database error writing record: ' . $e->getMessage()
    ]);
}
