<?php
/**
 * HYBRID.GRID - User Login API
 * Authenticates user credentials and sets up secure PHP sessions
 */

// Start session at the very beginning
session_start();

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
if (empty($data['username']) || empty($data['password'])) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Username and password are required.']);
    exit;
}

$username = trim($data['username']);
$password = $data['password'];

try {
    // Query user by username or email
    $stmt = $pdo->prepare("SELECT `id`, `username`, `email`, `password` FROM `users` WHERE `username` = ? OR `email` = ?");
    $stmt->execute([$username, $username]);
    $user = $stmt->fetch();

    if (!$user) {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Invalid username or password.']);
        exit;
    }

    // Verify hashed password
    if (password_verify($password, $user['password'])) {
        // Regenerate session ID for security (prevents session fixation)
        session_regenerate_id(true);

        // Store user state in PHP Session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['email'] = $user['email'];

        echo json_encode([
            'status' => 'success',
            'message' => 'Login successful!',
            'user' => [
                'username' => $user['username'],
                'email' => $user['email']
            ]
        ]);
    } else {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Invalid username or password.']);
    }

} catch (\PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database query failed: ' . $e->getMessage()
    ]);
}
