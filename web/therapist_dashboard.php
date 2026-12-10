<?php
$title = 'Therapist Dashboard';
require __DIR__ . '/includes/config.php';
require_role('therapist');

$display_name = $_SESSION['name'] ?? $_SESSION['user_name'] ?? $_SESSION['full_name'] ?? $_SESSION['username'] ?? 'Therapist';

/**
 * Helper to inspect columns of a table safely so queries and inserts
 * work smoothly across schema variations.
 */
function get_table_columns(mysqli $db, string $table): array {
    $safeTable = preg_replace('/[^a-zA-Z0-9_]/', '', $table);
    if ($safeTable === '') {
        return [];
    }
    $cols = [];
    try {
        $res = $db->query("SHOW COLUMNS FROM `{$safeTable}`");
        if ($res) {
            while ($row = $res->fetch_assoc()) {
                $cols[] = $row['Field'];
            }
        }
    } catch (\Throwable $e) {
        return [];
    }
    return $cols;
}

function table_exists(mysqli $db, string $table): bool {
    return !empty(get_table_columns($db, $table));
}

$childrenCols   = get_table_columns($db, 'children');
$agentLogsCols  = get_table_columns($db, 'agent_logs');
$hasPlansTable  = table_exists($db, 'therapy_plans');
$plansCols      = $hasPlansTable ? get_table_columns($db, 'therapy_plans') : [];

$childNameCol   = in_array('name', $childrenCols, true) ? 'name' : (in_array('full_name', $childrenCols, true) ? 'full_name' : 'id');
$hasAgeCol      = in_array('age', $childrenCols, true);
$hasTargetCol   = in_array('target_phoneme', $childrenCols, true) ? 'target_phoneme' : (in_array('notes', $childrenCols, true) ? 'notes' : null);

$selectedAttemptChildId = isset($_GET['attempt_child_id']) && $_GET['attempt_child_id'] !== ''
    ? (int)$_GET['attempt_child_id']
    : 0;

$flash = null;

// Handle POST CRUD actions
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = (string)($_POST['action'] ?? '');

    // 1. DELETE CHILD RECORD
    if ($action === 'delete_child') {
        $childId = (int)($_POST['child_id'] ?? 0);
        if ($childId > 0) {
            foreach (['attempts', 'agent_logs', 'therapy_plans'] as $depTable) {
                if (table_exists($db, $depTable)) {
                    $depCols = get_table_columns($db, $depTable);
                    if (in_array('child_id', $depCols, true)) {
                        $delDep = $db->prepare("DELETE FROM `{$depTable}` WHERE `child_id` = ?");
                        if ($delDep) {
                            $delDep->bind_param('i', $childId);
                            $delDep->execute();
                            $delDep->close();
                        }
                    }
                }
            }

            $stmt = $db->prepare('DELETE FROM `children` WHERE `id` = ?');
            if ($stmt) {
                $stmt->bind_param('i', $childId);
                if ($stmt->execute()) {
                    $flash = ['type' => 'ok', 'msg' => 'Child record removed from the system.'];
                } else {
                    $flash = ['type' => 'err', 'msg' => 'Unable to delete child record.'];
                }
                $stmt->close();
            }
        }
    }

    // 2A. APPROVE OR REJECT AGENT PLAN
    if ($action === 'review_plan') {
        $planId   = (int)($_POST['plan_id'] ?? 0);
        $decision = ($_POST['decision'] ?? '') === 'approved' ? 'approved' : 'rejected';

        if ($planId > 0) {
            if ($hasPlansTable && in_array('status', $plansCols, true)) {
                $stmt = $db->prepare('UPDATE `therapy_plans` SET `status` = ? WHERE `id` = ?');
                if ($stmt) {
                    $stmt->bind_param('si', $decision, $planId);
                    $stmt->execute();
                    $stmt->close();
                }
            }
            if (!empty($agentLogsCols)) {
                $sets = [];
                $types = '';
                $params = [];
                if (in_array('status', $agentLogsCols, true)) {
                    $sets[] = '`status` = ?';
                    $types .= 's';
                    $params[] = $decision;
                }
                if (in_array('review_status', $agentLogsCols, true)) {
                    $sets[] = '`review_status` = ?';
                    $types .= 's';
                    $params[] = $decision;
                }
                if (in_array('reason', $agentLogsCols, true) && empty($sets)) {
                    $noteTag = $decision === 'approved' ? '[Approved by Therapist]' : '[Rejected by Therapist]';
                    $sets[] = "`reason` = CONCAT(COALESCE(`reason`, ''), ' ', ?)";
                    $types .= 's';
                    $params[] = $noteTag;
                }
                if (!empty($sets)) {
                    $params[] = $planId;
                    $types .= 'i';
                    $stmt = $db->prepare('UPDATE `agent_logs` SET ' . implode(', ', $sets) . ' WHERE `id` = ?');
                    if ($stmt) {
                        $stmt->bind_param($types, ...$params);
                        $stmt->execute();
                        $stmt->close();
                    }
                }
            }
            $flash = [
                'type' => 'ok',
                'msg'  => $decision === 'approved' ? 'Practice plan approved for therapy.' : 'Practice plan marked as rejected.'
            ];
        }
    }

    // 2B. MODIFY EXISTING AGENT PLAN
    if ($action === 'modify_plan') {
        $planId     = (int)($_POST['plan_id'] ?? 0);
        $activity   = trim((string)($_POST['activity'] ?? ''));
        $phoneme    = trim((string)($_POST['phoneme'] ?? ''));
        $difficulty = max(1, min(5, (int)($_POST['difficulty'] ?? 1)));
        $reason     = trim((string)($_POST['reason'] ?? ''));

        if ($planId <= 0 || $activity === '' || $phoneme === '') {
            $flash = ['type' => 'err', 'msg' => 'Activity and target sound are required when modifying a plan.'];
        } else {
            if ($hasPlansTable) {
                $pSets = [];
                $pTypes = '';
                $pParams = [];
                if (in_array('activity', $plansCols, true)) { $pSets[] = '`activity` = ?'; $pTypes .= 's'; $pParams[] = $activity; }
                if (in_array('phoneme', $plansCols, true))  { $pSets[] = '`phoneme` = ?';  $pTypes .= 's'; $pParams[] = $phoneme; }
                if (in_array('difficulty', $plansCols, true)) { $pSets[] = '`difficulty` = ?'; $pTypes .= 'i'; $pParams[] = $difficulty; }
                if (in_array('reason', $plansCols, true))   { $pSets[] = '`reason` = ?';   $pTypes .= 's'; $pParams[] = $reason; }
                if (in_array('status', $plansCols, true))   { $pSets[] = "`status` = 'modified'"; }
                if (!empty($pSets)) {
                    $pParams[] = $planId;
                    $pTypes .= 'i';
                    $stmt = $db->prepare('UPDATE `therapy_plans` SET ' . implode(', ', $pSets) . ' WHERE `id` = ?');
                    if ($stmt) {
                        $stmt->bind_param($pTypes, ...$pParams);
                        $stmt->execute();
                        $stmt->close();
                    }
                }
            }

            if (!empty($agentLogsCols)) {
                $lSets = [];
                $lTypes = '';
                $lParams = [];
                if (in_array('activity', $agentLogsCols, true)) { $lSets[] = '`activity` = ?'; $lTypes .= 's'; $lParams[] = $activity; }
                if (in_array('phoneme', $agentLogsCols, true))  { $lSets[] = '`phoneme` = ?';  $lTypes .= 's'; $lParams[] = $phoneme; }
                if (in_array('difficulty', $agentLogsCols, true)) { $lSets[] = '`difficulty` = ?'; $lTypes .= 'i'; $lParams[] = $difficulty; }
                if (in_array('reason', $agentLogsCols, true))   { $lSets[] = '`reason` = ?';   $lTypes .= 's'; $lParams[] = $reason !== '' ? $reason : 'Modified by therapist'; }
                if (in_array('source', $agentLogsCols, true))   { $lSets[] = "`source` = 'therapist_modified'"; }
                if (in_array('status', $agentLogsCols, true))   { $lSets[] = "`status` = 'modified'"; }

                if (!empty($lSets)) {
                    $lParams[] = $planId;
                    $lTypes .= 'i';
                    $stmt = $db->prepare('UPDATE `agent_logs` SET ' . implode(', ', $lSets) . ' WHERE `id` = ?');
                    if ($stmt) {
                        $stmt->bind_param($lTypes, ...$lParams);
                        $stmt->execute();
                        $stmt->close();
                    }
                }
            }

            $flash = ['type' => 'ok', 'msg' => 'Practice plan updated and saved.'];
        }
    }

    // 2C. CREATE CUSTOM THERAPIST PLAN
    if ($action === 'create_plan') {
        $childId    = (int)($_POST['child_id'] ?? 0);
        $activity   = trim((string)($_POST['activity'] ?? 'say_it'));
        $phoneme    = trim((string)($_POST['phoneme'] ?? ''));
        $difficulty = max(1, min(5, (int)($_POST['difficulty'] ?? 1)));
        $reason     = trim((string)($_POST['reason'] ?? 'Custom therapist plan'));

        if ($childId <= 0 || $phoneme === '') {
            $flash = ['type' => 'err', 'msg' => 'Please choose a child and enter a target sound to create a plan.'];
        } else {
            if ($hasPlansTable) {
                $insCols = [];
                $insPlace = [];
                $insTypes = '';
                $insVals = [];
                if (in_array('child_id', $plansCols, true))   { $insCols[] = '`child_id`';   $insPlace[] = '?'; $insTypes .= 'i'; $insVals[] = $childId; }
                if (in_array('activity', $plansCols, true))   { $insCols[] = '`activity`';   $insPlace[] = '?'; $insTypes .= 's'; $insVals[] = $activity; }
                if (in_array('phoneme', $plansCols, true))    { $insCols[] = '`phoneme`';    $insPlace[] = '?'; $insTypes .= 's'; $insVals[] = $phoneme; }
                if (in_array('difficulty', $plansCols, true)) { $insCols[] = '`difficulty`'; $insPlace[] = '?'; $insTypes .= 'i'; $insVals[] = $difficulty; }
                if (in_array('reason', $plansCols, true))     { $insCols[] = '`reason`';     $insPlace[] = '?'; $insTypes .= 's'; $insVals[] = $reason; }
                if (in_array('status', $plansCols, true))     { $insCols[] = '`status`';     $insPlace[] = '?'; $insTypes .= 's'; $insVals[] = 'approved'; }

                if (!empty($insCols)) {
                    $sql = 'INSERT INTO `therapy_plans` (' . implode(', ', $insCols) . ') VALUES (' . implode(', ', $insPlace) . ')';
                    $stmt = $db->prepare($sql);
                    if ($stmt) {
                        $stmt->bind_param($insTypes, ...$insVals);
                        $stmt->execute();
                        $stmt->close();
                    }
                }
            }

            if (!empty($agentLogsCols)) {
                $lCols = [];
                $lPlace = [];
                $lTypes = '';
                $lVals = [];
                if (in_array('child_id', $agentLogsCols, true))   { $lCols[] = '`child_id`';   $lPlace[] = '?'; $lTypes .= 'i'; $lVals[] = $childId; }
                if (in_array('activity', $agentLogsCols, true))   { $lCols[] = '`activity`';   $lPlace[] = '?'; $lTypes .= 's'; $lVals[] = $activity; }
                if (in_array('phoneme', $agentLogsCols, true))    { $lCols[] = '`phoneme`';    $lPlace[] = '?'; $lTypes .= 's'; $lVals[] = $phoneme; }
                if (in_array('difficulty', $agentLogsCols, true)) { $lCols[] = '`difficulty`'; $lPlace[] = '?'; $lTypes .= 'i'; $lVals[] = $difficulty; }
                if (in_array('reason', $agentLogsCols, true))     { $lCols[] = '`reason`';     $lPlace[] = '?'; $lTypes .= 's'; $lVals[] = $reason; }
                if (in_array('source', $agentLogsCols, true))     { $lCols[] = '`source`';     $lPlace[] = '?'; $lTypes .= 's'; $lVals[] = 'therapist'; }
                if (in_array('status', $agentLogsCols, true))     { $lCols[] = '`status`';     $lPlace[] = '?'; $lTypes .= 's'; $lVals[] = 'approved'; }

                if (!empty($lCols)) {
                    $sql = 'INSERT INTO `agent_logs` (' . implode(', ', $lCols) . ') VALUES (' . implode(', ', $lPlace) . ')';
                    $stmt = $db->prepare($sql);
                    if ($stmt) {
                        $stmt->bind_param($lTypes, ...$lVals);
                        $stmt->execute();
                        $stmt->close();
                    }
                }
            }

            $flash = ['type' => 'ok', 'msg' => 'Custom therapist practice plan created!'];
        }
    }
}

// Fetch children list for Patient Management, Create Plan dropdown, and Attempts filter
$childrenSelect = ['id', "`{$childNameCol}` AS child_name"];
if ($hasAgeCol) $childrenSelect[] = '`age`';
if ($hasTargetCol) $childrenSelect[] = "`{$hasTargetCol}` AS extra_info";

$childrenRes = $db->query('SELECT ' . implode(', ', $childrenSelect) . ' FROM `children` ORDER BY `id` DESC');
$children = $childrenRes ? $childrenRes->fetch_all(MYSQLI_ASSOC) : [];

// Fetch practice plans (prefers therapy_plans if present, otherwise agent_logs)
if ($hasPlansTable) {
    $statusExpr = in_array('status', $plansCols, true) ? 'p.status' : "'pending'";
    $sourceExpr = in_array('source', $plansCols, true) ? 'p.source' : "'agent'";
    $plansRes = $db->query("SELECT p.id, p.child_id, c.`{$childNameCol}` AS child, p.activity, p.phoneme, p.difficulty, p.reason, {$sourceExpr} AS source, {$statusExpr} AS status
                            FROM `therapy_plans` p
                            LEFT JOIN `children` c ON c.id = p.child_id
                            ORDER BY p.id DESC LIMIT 12");
} else {
    $statusExpr = in_array('status', $agentLogsCols, true) ? 'g.status' : "'pending'";
    $sourceExpr = in_array('source', $agentLogsCols, true) ? 'g.source' : "'agent'";
    $plansRes = $db->query("SELECT g.id, g.child_id, c.`{$childNameCol}` AS child, g.activity, g.phoneme, g.difficulty, g.reason, {$sourceExpr} AS source, {$statusExpr} AS status
                            FROM `agent_logs` g
                            LEFT JOIN `children` c ON c.id = g.child_id
                            ORDER BY g.id DESC LIMIT 12");
}
$plans = $plansRes ? $plansRes->fetch_all(MYSQLI_ASSOC) : [];

// Fetch recent attempts (optionally filtered by selected child)
$attemptsSql = "SELECT a.child_id, c.`{$childNameCol}` AS child, w.word, w.phoneme, a.diagnostic_score, a.passed, a.created_at
                FROM attempts a
                LEFT JOIN children c ON c.id = a.child_id
                LEFT JOIN words w ON w.id = a.word_id";
if ($selectedAttemptChildId > 0) {
    $attemptsSql .= " WHERE a.child_id = ?";
}
$attemptsSql .= " ORDER BY a.id DESC LIMIT 10";

$attempts = [];
if ($selectedAttemptChildId > 0) {
    $attStmt = $db->prepare($attemptsSql);
    if ($attStmt) {
        $attStmt->bind_param('i', $selectedAttemptChildId);
        $attStmt->execute();
        $attempts = $attStmt->get_result()->fetch_all(MYSQLI_ASSOC);
        $attStmt->close();
    }
} else {
    $attemptsRes = $db->query($attemptsSql);
    $attempts = $attemptsRes ? $attemptsRes->fetch_all(MYSQLI_ASSOC) : [];
}

$totalChildren = count($children);
$totalPlans    = count($plans);
$approvedCount = count(array_filter($plans, fn($pl) => ($pl['status'] ?? '') === 'approved' || ($pl['source'] ?? '') === 'therapist'));
$passedCount   = count(array_filter($attempts, fn($at) => !empty($at['passed'])));

require __DIR__ . '/includes/header.php';
?>
<link rel="stylesheet" href="/kelma/kelma/web/assets/css/therapist-dashboard.css">

<div class="container therapist-portal">
  <section class="td-hero">
    <div>
      <h1>👩‍⚕️ Therapist Clinical Portal 🧑‍⚕️</h1>
      <p>Welcome back, <?= e($display_name) ?> — manage child profiles, guide AI practice plans, and review speech progress.</p>
    </div>
    <div class="td-hero-pills">
      <span class="td-chip mint">🩺 Clinical Oversight</span>
      <span class="td-chip yellow">🇪🇬 Egyptian Arabic (ar-EG)</span>
      <span class="td-chip">🔒 Zero Raw Audio Stored</span>
    </div>
  </section>

  <?php if ($flash): ?>
    <div class="td-alert <?= $flash['type'] === 'ok' ? 'ok' : 'err' ?>">
      <?= $flash['type'] === 'ok' ? '✅' : '⚠️' ?> <?= e($flash['msg']) ?>
    </div>
  <?php endif; ?>

  <section class="td-stats-grid">
    <div class="td-stat-card blue">
      <div class="td-stat-label">Active Children</div>
      <div class="td-stat-value"><?= $totalChildren ?></div>
    </div>
    <div class="td-stat-card yellow">
      <div class="td-stat-label">Practice Plans</div>
      <div class="td-stat-value"><?= $totalPlans ?></div>
    </div>
    <div class="td-stat-card mint">
      <div class="td-stat-label">Approved / Custom Plans</div>
      <div class="td-stat-value"><?= $approvedCount ?></div>
    </div>
    <div class="td-stat-card coral">
      <div class="td-stat-label">Shown Passed Attempts</div>
      <div class="td-stat-value"><?= $passedCount ?> / <?= count($attempts) ?></div>
    </div>
  </section>

  <!-- 1. PATIENT MANAGEMENT (DELETE ONLY) -->
  <section class="td-panel">
    <div class="td-panel-header">
      <h2>👧 Patient Records 🧒</h2>
      <span class="td-chip"><?= $totalChildren ?> Children</span>
    </div>

    <div class="td-table-wrap">
      <table class="td-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Child Name</th>
            <?php if ($hasAgeCol): ?><th>Age</th><?php endif; ?>
            <?php if ($hasTargetCol): ?><th>Target / Notes</th><?php endif; ?>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($children as $ch): ?>
            <?php
              $cid   = (int)$ch['id'];
              $cname = (string)($ch['child_name'] ?? '');
              $cage  = $hasAgeCol ? (string)($ch['age'] ?? '') : '';
              $cextra = $hasTargetCol ? (string)($ch['extra_info'] ?? '') : '';
            ?>
            <tr>
              <td>#<?= $cid ?></td>
              <td><strong><?= e($cname) ?></strong></td>
              <?php if ($hasAgeCol): ?><td><?= $cage !== '' ? e($cage) . ' yrs' : '—' ?></td><?php endif; ?>
              <?php if ($hasTargetCol): ?><td><?= $cextra !== '' ? e($cextra) : '—' ?></td><?php endif; ?>
              <td>
                <form method="post" class="td-inline-form" onsubmit="return confirm('Delete this child record? This action cannot be undone.');">
                  <input type="hidden" name="action" value="delete_child">
                  <input type="hidden" name="child_id" value="<?= $cid ?>">
                  <button type="submit" class="td-btn td-btn-sm td-btn-coral">🗑️ Delete</button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
          <?php if (!$children): ?>
            <tr><td colspan="5">No child profiles found yet.</td></tr>
          <?php endif; ?>
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. THERAPY AGENT PLANS (APPROVE, REJECT, MODIFY, CREATE) -->
  <section class="td-panel">
    <div class="td-panel-header">
      <h2>🤖 Therapy Agent Practice Plans</h2>
      <span class="td-chip yellow">Review &amp; Customize</span>
    </div>

    <!-- Create Custom Plan Form -->
    <form method="post" style="margin-bottom: 1.5rem; background: #F9FCFE; padding: 1.1rem; border-radius: 16px; border: 2px dashed #C7DCE6;">
      <input type="hidden" name="action" value="create_plan">
      <div class="td-form-grid">
        <div class="td-field">
          <label for="newPlanChild">Child</label>
          <select id="newPlanChild" name="child_id" required>
            <option value="">Select child...</option>
            <?php foreach ($children as $ch): ?>
              <option value="<?= (int)$ch['id'] ?>"><?= e($ch['child_name']) ?></option>
            <?php endforeach; ?>
          </select>
        </div>

        <div class="td-field">
          <label for="newPlanActivity">Game Activity</label>
          <select id="newPlanActivity" name="activity">
            <option value="say_it">Say It &amp; Collect It</option>
            <option value="word_hunt">Word Hunt</option>
            <option value="speech_rocket">Speech Rocket</option>
          </select>
        </div>

        <div class="td-field">
          <label for="newPlanPhoneme">Target Sound (/phoneme/)</label>
          <input id="newPlanPhoneme" type="text" name="phoneme" placeholder="e.g. ر or س" required>
        </div>

        <div class="td-field">
          <label for="newPlanDifficulty">Level (1–5)</label>
          <input id="newPlanDifficulty" type="number" name="difficulty" min="1" max="5" value="1" required>
        </div>

        <div class="td-field">
          <label for="newPlanReason">Clinical Note / Goal</label>
          <input id="newPlanReason" type="text" name="reason" placeholder="e.g. Initial word position practice">
        </div>

        <div class="td-field">
          <button type="submit" class="td-btn td-btn-mint">➕ Create Plan</button>
        </div>
      </div>
    </form>

    <div class="td-table-wrap">
      <table class="td-table">
        <thead>
          <tr>
            <th>Child</th>
            <th>Activity</th>
            <th>Sound</th>
            <th>Level</th>
            <th>Reason / Notes</th>
            <th>Source</th>
            <th>Status</th>
            <th>Review Actions</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($plans as $p): ?>
            <?php
              $pid       = (int)($p['id'] ?? 0);
              $pActivity = (string)($p['activity'] ?? '');
              $pPhoneme  = (string)($p['phoneme'] ?? '');
              $pDiff     = (int)($p['difficulty'] ?? 1);
              $pReason   = (string)($p['reason'] ?? '');
              $pSource   = (string)($p['source'] ?? 'agent');
              $pStatus   = (string)($p['status'] ?? 'pending');
            ?>
            <tr>
              <td><strong><?= e($p['child'] ?? 'Child') ?></strong></td>
              <td><?= e($pActivity) ?></td>
              <td>/<?= e($pPhoneme) ?>/</td>
              <td><?= $pDiff ?></td>
              <td><?= e($pReason) ?></td>
              <td><span class="td-badge <?= e($pSource) ?>"><?= e($pSource) ?></span></td>
              <td><span class="td-badge <?= e($pStatus) ?>"><?= e($pStatus) ?></span></td>
              <td>
                <div class="td-actions">
                  <form method="post" class="td-inline-form">
                    <input type="hidden" name="action" value="review_plan">
                    <input type="hidden" name="plan_id" value="<?= $pid ?>">
                    <input type="hidden" name="decision" value="approved">
                    <button type="submit" class="td-btn td-btn-sm td-btn-mint">✅ Approve</button>
                  </form>

                  <form method="post" class="td-inline-form">
                    <input type="hidden" name="action" value="review_plan">
                    <input type="hidden" name="plan_id" value="<?= $pid ?>">
                    <input type="hidden" name="decision" value="rejected">
                    <button type="submit" class="td-btn td-btn-sm td-btn-coral">✖️ Reject</button>
                  </form>

                  <button type="button"
                          class="td-btn td-btn-sm td-btn-yellow"
                          onclick="openModifyPlanModal(<?= $pid ?>, <?= json_encode($pActivity) ?>, <?= json_encode($pPhoneme) ?>, <?= $pDiff ?>, <?= json_encode($pReason) ?>)">
                    🛠️ Modify
                  </button>
                </div>
              </td>
            </tr>
          <?php endforeach; ?>
          <?php if (!$plans): ?>
            <tr><td colspan="8">No practice plans available yet. Create one above!</td></tr>
          <?php endif; ?>
        </tbody>
      </table>
    </div>
  </section>

  <!-- 3. RECENT SPEECH ATTEMPTS WITH CHILD FILTER -->
  <section class="td-panel">
    <div class="td-panel-header">
      <h2>📊 Patient Recent Speech Attempts</h2>
      <form method="get" class="td-actions" aria-label="Filter recent attempts by child">
        <label for="attemptChildFilter" style="font-weight: 800; color: var(--td-navy);">Child:</label>
        <select id="attemptChildFilter"
                name="attempt_child_id"
                onchange="this.form.submit()"
                style="padding: 0.45rem 0.8rem; border: 2px solid #D5E0E6; border-radius: 999px; font-family: inherit; font-weight: 700; color: var(--td-navy); background: #FFFFFF;">
          <option value="">Pick a Child</option>
          <?php foreach ($children as $ch): ?>
            <?php $cid = (int)$ch['id']; ?>
            <option value="<?= $cid ?>" <?= $selectedAttemptChildId === $cid ? 'selected' : '' ?>>
              <?= e($ch['child_name']) ?>
            </option>
          <?php endforeach; ?>
        </select>
        <?php if ($selectedAttemptChildId > 0): ?>
          <a href="therapist_dashboard.php" class="td-btn td-btn-sm td-btn-ghost">Reset</a>
        <?php endif; ?>
      </form>
    </div>

    <div class="td-table-wrap">
      <table class="td-table">
        <thead>
          <tr>
            <th>Child</th>
            <th>Word</th>
            <th>Sound</th>
            <th>Diagnostic Score</th>
            <th>Result</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($attempts as $a): ?>
            <tr>
              <td><strong><?= e($a['child'] ?? 'Child') ?></strong></td>
              <td><?= e($a['word'] ?? '—') ?></td>
              <td>/<?= e($a['phoneme'] ?? '—') ?>/</td>
              <td><?= e($a['diagnostic_score'] ?? 0) ?></td>
              <td><?= !empty($a['passed']) ? '✅ Passed' : '❌ Retry' ?></td>
              <td><?= e($a['created_at'] ?? '—') ?></td>
            </tr>
          <?php endforeach; ?>
          <?php if (!$attempts): ?>
            <tr><td colspan="6">No speech attempts recorded for this selection yet.</td></tr>
          <?php endif; ?>
        </tbody>
      </table>
    </div>
  </section>
</div>

<!-- MODIFY PLAN MODAL -->
<div class="td-modal-backdrop" id="modifyPlanModal" aria-hidden="true">
  <div class="td-modal-card">
    <div class="td-modal-head">
      <h3>🛠️ Modify Practice Plan</h3>
      <button type="button" class="td-modal-close" onclick="closeModal('modifyPlanModal')">✕</button>
    </div>
    <form method="post">
      <input type="hidden" name="action" value="modify_plan">
      <input type="hidden" id="modPlanId" name="plan_id">
      <div class="td-modal-body">
        <div class="td-field">
          <label for="modPlanActivity">Game Activity</label>
          <select id="modPlanActivity" name="activity">
            <option value="say_it">Say It &amp; Collect It</option>
            <option value="word_hunt">Word Hunt</option>
            <option value="speech_rocket">Speech Rocket</option>
          </select>
        </div>
        <div class="td-field">
          <label for="modPlanPhoneme">Target Sound (/phoneme/)</label>
          <input id="modPlanPhoneme" type="text" name="phoneme" required>
        </div>
        <div class="td-field">
          <label for="modPlanDifficulty">Difficulty Level (1–5)</label>
          <input id="modPlanDifficulty" type="number" name="difficulty" min="1" max="5" required>
        </div>
        <div class="td-field">
          <label for="modPlanReason">Clinical Reason / Guidance</label>
          <textarea id="modPlanReason" name="reason" rows="2"></textarea>
        </div>
      </div>
      <div class="td-modal-foot">
        <button type="button" class="td-btn td-btn-ghost" onclick="closeModal('modifyPlanModal')">Cancel</button>
        <button type="submit" class="td-btn td-btn-yellow">Save Modified Plan</button>
      </div>
    </form>
  </div>
</div>

<script>
function openModifyPlanModal(id, activity, phoneme, difficulty, reason) {
  document.getElementById('modPlanId').value = id;
  document.getElementById('modPlanActivity').value = activity || 'say_it';
  document.getElementById('modPlanPhoneme').value = phoneme || '';
  document.getElementById('modPlanDifficulty').value = difficulty || 1;
  document.getElementById('modPlanReason').value = reason || '';
  document.getElementById('modifyPlanModal').classList.add('open');
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('open');
}

document.querySelectorAll('.td-modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      backdrop.classList.remove('open');
    }
  });
});
</script>

<?php require __DIR__ . '/includes/footer.php'; ?>