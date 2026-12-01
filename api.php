<?php
header("Content-Type: application/json");

$host = "localhost";
$user = "root";
$pass = "";
$dbname = "chronos48_db";

$conn = new mysqli($host, $user, $pass, $dbname);

if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Database connection failed: " . $conn->connect_error
    ]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $rawInput = file_get_contents("php://input");
    $data = json_decode($rawInput, true);

    if (!$data || empty($data['date'])) {
        http_response_code(400);
        echo json_encode(["status" => "error", "message" => "Invalid JSON payload"]);
        exit;
    }

    $date = $conn->real_escape_string($data['date']);
    $sessions = $conn->real_escape_string(json_encode($data['sessions'] ?? []));
    $prayers = $conn->real_escape_string(json_encode($data['prayers'] ?? []));
    $meals = $conn->real_escape_string(json_encode($data['meals'] ?? []));
    $screen = (int)($data['screenTime'] ?? 0);
    $freeSlot = (int)($data['freeSlot'] ?? -1);
    $completed = (int)($data['completedCount'] ?? 0);
    $missed = (int)($data['missedCount'] ?? 0);

    $sql = "INSERT INTO daily_logs (
                log_date, sessions_json, prayers_json, meals_json,
                screen_time_mins, free_slot_index, completed_count, missed_count
            ) VALUES (
                '$date', '$sessions', '$prayers', '$meals',
                $screen, $freeSlot, $completed, $missed
            )
            ON DUPLICATE KEY UPDATE
                sessions_json = VALUES(sessions_json),
                prayers_json = VALUES(prayers_json),
                meals_json = VALUES(meals_json),
                screen_time_mins = VALUES(screen_time_mins),
                free_slot_index = VALUES(free_slot_index),
                completed_count = VALUES(completed_count),
                missed_count = VALUES(missed_count)";

    if ($conn->query($sql)) {
        echo json_encode(["status" => "success", "date" => $date]);
    } else {
        http_response_code(500);
        echo json_encode(["status" => "error", "message" => $conn->error]);
    }
} elseif ($method === 'GET') {
    $result = $conn->query("SELECT * FROM daily_logs ORDER BY log_date DESC");
    $logs = [];

    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $logs[] = $row;
        }
    }

    echo json_encode($logs);
} else {
    http_response_code(405);
    echo json_encode(["status" => "error", "message" => "Method not allowed"]);
}

$conn->close();
?>