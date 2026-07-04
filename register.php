<?php
/**
 * HYBRID.GRID - User Registration API
 * Registers a new user with secure password hashing
 */

header('Content-Type: application/json');

// Check if request is POST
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

if (!$data) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid JSON input.']);
    exit;
}

// Verify fields
if (empty($data['username']) || empty($data['email']) || empty($data['password'])) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Username, email, and password are required.']);
    exit;
}

// Validation
$username = trim(filter_var($data['username'], FILTER_SANITIZE_SPECIAL_CHARS));
$email = filter_var(trim($data['email']), FILTER_VALIDATE_EMAIL);
$password = $data['password'];

if ($email === false) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Invalid email address format.']);
    exit;
}

if (strlen($username) < 3 || strlen($username) > 50) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Username must be between 3 and 50 characters.']);
    exit;
}

if (strlen($password) < 6) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Password must be at least 6 characters long.']);
    exit;
}

try {
    // Check if username or email is already registered
    $stmt = $pdo->prepare("SELECT `id` FROM `users` WHERE `username` = ? OR `email` = ?");
    $stmt->execute([$username, $email]);
    if ($stmt->rowCount() > 0) {
        http_response_code(409);
        echo json_encode(['status' => 'error', 'message' => 'Username or Email is already registered.']);
        exit;
    }

    // Securely hash password
    $password_hash = password_hash($password, PASSWORD_BCRYPT);

    // Insert user record
    $insertStmt = $pdo->prepare("INSERT INTO `users` (`username`, `email`, `password`) VALUES (?, ?, ?)");
    $insertStmt->execute([$username, $email, $password_hash]);

    echo json_encode([
        'status' => 'success',
        'message' => 'Account created successfully! You can now log in.'
    ]);

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Registration failed due to database error: ' . $e->getMessage()
    ]);
}
