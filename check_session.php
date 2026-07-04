<?php
/**
 * HYBRID.GRID - Session Validator API
 * Checks user authentication status and returns logged-in state to client
 */

session_start();

header('Content-Type: application/json');

if (isset($_SESSION['user_id'])) {
    echo json_encode([
        'status' => 'success',
        'logged_in' => true,
        'username' => $_SESSION['username'],
        'email' => $_SESSION['email']
    ]);
} else {
    echo json_encode([
        'status' => 'success',
        'logged_in' => false
    ]);
}
