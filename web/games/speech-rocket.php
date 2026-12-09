<?php
require_once __DIR__ . '/../includes/config.php';
require_role('parent');

$parentId = (int)($_SESSION['user_id'] ?? $_SESSION['id'] ?? 0);
$childId  = (int)($_GET['child_id'] ?? $_SESSION['child_id'] ?? $_SESSION['active_child_id'] ?? 0);

// Verify child belongs to parent (or fall back to parent's first child)
$child = null;
if ($childId > 0) {
    $stmt = $db->prepare('SELECT * FROM children WHERE id = ? AND parent_id = ? LIMIT 1');
    $stmt->bind_param('ii', $childId, $parentId);
    $stmt->execute();
    $child = $stmt->get_result()->fetch_assoc();
    $stmt->close();
}
if (!$child && $parentId > 0) {
    $stmt = $db->prepare('SELECT * FROM children WHERE parent_id = ? ORDER BY id ASC LIMIT 1');
    $stmt->bind_param('i', $parentId);
    $stmt->execute();
    $child = $stmt->get_result()->fetch_assoc();
    $stmt->close();
}
if (!$child) {
    header('Location: /kelma/kelma/web/parent/child_profile.php');
    exit;
}

$childId = (int)$child['id'];
$_SESSION['child_id'] = $childId;
$_SESSION['active_child_id'] = $childId;
$_SESSION['child_name'] = $child['full_name'] ?? $child['name'];

// Handle AJAX star save when a sentence is spoken correctly (+2 stars)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && (($_POST['action'] ?? '') === 'award_stars')) {
    $starsEarned = (int)($_POST['stars'] ?? 2);
    if ($starsEarned !== 2) {
        $starsEarned = 2;
    }
    $level = in_array($_POST['level'] ?? '', ['easy', 'medium', 'hard'], true) ? $_POST['level'] : 'easy';
    $sentenceText = trim((string)($_POST['sentence'] ?? ''));

    // Inspect available columns on attempts table so insert stays resilient
    $cols = [];
    $colRes = $db->query('SHOW COLUMNS FROM attempts');
    if ($colRes) {
        while ($row = $colRes->fetch_assoc()) {
            $cols[] = $row['Field'];
        }
    }

    $inserted = false;
    if (!empty($cols)) {
        $insertCols = [];
        $placeholders = [];
        $types = '';
        $values = [];

        if (in_array('child_id', $cols, true)) {
            $insertCols[] = 'child_id';
            $placeholders[] = '?';
            $types .= 'i';
            $values[] = $childId;
        }
        if (in_array('game_name', $cols, true)) {
            $insertCols[] = 'game_name';
            $placeholders[] = '?';
            $types .= 's';
            $values[] = 'speech_rocket';
        } elseif (in_array('activity', $cols, true)) {
            $insertCols[] = 'activity';
            $placeholders[] = '?';
            $types .= 's';
            $values[] = 'speech_rocket';
        }
        if (in_array('passed', $cols, true)) {
            $insertCols[] = 'passed';
            $placeholders[] = '?';
            $types .= 'i';
            $values[] = 1;
        }
        if (in_array('diagnostic_score', $cols, true)) {
            $insertCols[] = 'diagnostic_score';
            $placeholders[] = '?';
            $types .= 'i';
            $values[] = 100;
        }
        if (in_array('motivational_stars', $cols, true)) {
            $insertCols[] = 'motivational_stars';
            $placeholders[] = '?';
            $types .= 'i';
            $values[] = $starsEarned;
        } elseif (in_array('stars_earned', $cols, true)) {
            $insertCols[] = 'stars_earned';
            $placeholders[] = '?';
            $types .= 'i';
            $values[] = $starsEarned;
        }

        if (!empty($insertCols)) {
            $sql = 'INSERT INTO attempts (' . implode(', ', $insertCols) . ') VALUES (' . implode(', ', $placeholders) . ')';
            $insStmt = $db->prepare($sql);
            if ($insStmt) {
                $insStmt->bind_param($types, ...$values);
                $inserted = $insStmt->execute();
                $insStmt->close();
            }
        }
    }

    $totalStars = 0;
    $sStmt = $db->prepare('SELECT COALESCE(SUM(motivational_stars), 0) AS total_stars FROM attempts WHERE child_id = ?');
    if ($sStmt) {
        $sStmt->bind_param('i', $childId);
        $sStmt->execute();
        $totalStars = (int)($sStmt->get_result()->fetch_assoc()['total_stars'] ?? 0);
        $sStmt->close();
    }

    json_out([
        'ok' => true,
        'saved' => $inserted,
        'level' => $level,
        'sentence' => $sentenceText,
        'added_stars' => $starsEarned,
        'total_stars' => $totalStars,
    ]);
}

$starStmt = $db->prepare('SELECT COALESCE(SUM(motivational_stars), 0) AS total_stars FROM attempts WHERE child_id = ?');
$starStmt->bind_param('i', $childId);
$starStmt->execute();
$totalStars = (int)($starStmt->get_result()->fetch_assoc()['total_stars'] ?? 0);
$starStmt->close();

$childName = htmlspecialchars($child['full_name'] ?? $child['name'] ?? 'Hero');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Kelma — Speech Rocket 🚀</title>
  <link rel="stylesheet" href="/kelma/kelma/web/assets/css/speech-rocket.css">
</head>
<body class="rocket-body"
      data-child-id="<?= $childId ?>"
      data-endpoint="/kelma/kelma/web/games/speech-rocket.php?child_id=<?= $childId ?>">

  <header class="sr-topbar">
    <a href="/kelma/kelma/web/games/hub.php?child_id=<?= $childId ?>" class="sr-back-btn">
      ← Back to Hub
    </a>

    <div class="sr-level-group" role="group" aria-label="Choose game level">
      <span class="sr-level-label">Level:</span>
      <button type="button" class="sr-level-btn active" data-level="easy">Easy</button>
      <button type="button" class="sr-level-btn" data-level="medium">Medium</button>
      <button type="button" class="sr-level-btn" data-level="hard">Hard</button>
    </div>

    <div class="sr-hud-badges">
      <div class="sr-pill-badge" id="srLevelStarsBadge">⭐ Level Stars: 0 / 4</div>
      <div class="sr-pill-badge blue" id="srTotalStarsBadge">🏆 Total Stars: <?= $totalStars ?></div>
    </div>
  </header>

  <main class="sr-container">
    <div class="sr-title-bar">
      <div>
        <h1>🚀 Speech Rocket — <?= $childName ?></h1>
        <p class="sr-subtitle">Read each Egyptian Arabic sentence aloud to fill the rocket fuel meter and blast off!</p>
      </div>
      <button type="button" class="sr-reset-btn" id="srNewRoundBtn">🔄 New Sentences</button>
    </div>

    <!-- ROCKET LAUNCH TOWER & FUEL METER -->
    <section class="sr-tower-card" aria-label="Rocket Launch Tower and Fuel Meter">
      <div class="sr-tower-header">Rocket Launch Tower &amp; Fuel Meter</div>
      <div class="sr-tower-grid">
        <div class="sr-launch-pad">
          <div class="sr-rocket" id="srRocket">🚀</div>
          <div class="sr-pad-base"></div>
        </div>

        <div>
          <div class="sr-fuel-title-row">
            <span class="sr-fuel-label" id="srFuelTitle">FUEL LEVEL (4 Stars to Launch)</span>
            <span class="sr-fuel-percent" id="srFuelPercent">0% (0 / 4 Stars)</span>
          </div>
          <div class="sr-fuel-track">
            <div class="sr-fuel-fill" id="srFuelFill"></div>
          </div>
          <div class="sr-fuel-status" id="srFuelStatus">
            Earn 4 stars to launch! (+2 stars for each sentence read correctly)
          </div>
          <div class="sr-win-banner" id="srWinBanner">
            🎉 yay, you won ! 🚀✨
          </div>
        </div>
      </div>
    </section>

    <!-- SENTENCE PROMPT -->
    <section class="sr-prompt-card" aria-label="Sentence Prompt">
      <div class="sr-prompt-top">
        <div class="sr-prompt-heading">Sentence Prompt (7 Egyptian Arabic Categories)</div>
        <div class="sr-counter-badge" id="srSentenceCounter">Sentence 1 of 2</div>
      </div>

      <div class="sr-meta-strip">
        <span class="sr-tag pattern" id="srPatternTag">Structure: Subject - Verb (فاعل - فعل)</span>
        <span class="sr-tag category" id="srCategoriesTag">Categories: الحيوانات • الأكل</span>
      </div>

      <div class="sr-sentence-box">
        <div class="sr-sentence-text" id="srSentenceText">القطة بتاكل</div>
        <div class="sr-word-chips" id="srWordChips"></div>
      </div>

      <div class="sr-controls">
        <button type="button" class="sr-mic-btn" id="srMicBtn">
          🎙️ PRESS TO SPEAK
        </button>
        <button type="button" class="sr-secondary-btn" id="srListenBtn">
          🔊 Listen
        </button>
        <button type="button" class="sr-secondary-btn" id="srVerifyBtn" title="Confirm reading if browser speech recognition is unavailable">
          ✅ I Read It! (+2 ⭐)
        </button>
      </div>

      <div class="sr-feedback" id="srFeedback">
        Press the microphone and read the sentence aloud to earn +2 stars!
      </div>
      <div class="sr-transcript" id="srTranscript"></div>
    </section>
  </main>

  <script src="/kelma/kelma/web/assets/js/speech-rocket.js"></script>
</body>
</html>