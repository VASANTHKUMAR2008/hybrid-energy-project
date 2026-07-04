<?php
/**
 * HYBRID.GRID - Database Connection
 * Configures connection to MySQL for local XAMPP environment
 */

$host = '127.0.0.1';
$db   = 'hybrid_energy_db';
$user = 'root';
$pass = '';
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (\PDOException $e) {
    // If the database does not exist yet, we catch the exception so that
    // setup_db.php can create it. In standard scripts we throw the error.
    if ($e->getCode() == 1049) {
        // Database not found error, setup_db.php will resolve this.
        $pdo = null;
    } else {
        // Connection error (e.g. host down)
        header('Content-Type: application/json');
        echo json_encode([
            'status' => 'error',
            'message' => 'Database connection failed: ' . $e->getMessage()
        ]);
        exit;
    }
}
