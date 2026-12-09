<?php
require 'includes/config.php';
require 'includes/header.php';
?>
<link rel="stylesheet" href="assets/css/policy.css">

<div class="policy-page">
    <section class="container policy-hero">
        <span class="hero-label">Kelma Legal &amp; Care</span>
        <h1>Security</h1>
        <p class="policy-subtitle">
            How Kelma helps safeguard accounts, database records, and user interactions.
        </p>
    </section>

    <section class="container policy-content">
        <div class="policy-card">
            <h2>1. Account &amp; Role Protection</h2>
            <p>
                Kelma uses session-based authentication and role checks so users can only access features and views
                intended for their assigned role (such as parent, therapist, or general visitor).
            </p>
        </div>

        <div class="policy-card card-mint">
            <h2>2. Database &amp; Input Safeguards</h2>
            <ul>
                <li><strong>Prepared Statements:</strong> Database queries use parameterized statements to help prevent SQL injection.</li>
                <li><strong>Input Validation &amp; Escaping:</strong> Form inputs are validated on the server, and dynamic text rendered in HTML is escaped to protect against cross-site scripting (XSS).</li>
                <li><strong>UTF-8 Encoding:</strong> Connections and pages use <code>utf8mb4</code> so Arabic and English text are stored and displayed reliably.</li>
            </ul>
        </div>

        <div class="policy-card card-yellow">
            <h2>3. Configuration &amp; Environment Hygiene</h2>
            <p>
                Database credentials and external API keys (such as speech/scoring or AI services) are kept in server
                configuration rather than exposed in public client-side code.
            </p>
        </div>

        <div class="policy-card card-peach">
            <h2>4. Reporting a Security Concern</h2>
            <p>
                If you notice unusual behavior, a broken access check, or a potential vulnerability in Kelma, please
                report it promptly via <a href="ContactUs.php">Contact Us</a> with clear details so our team can investigate.
            </p>
        </div>

        <div class="policy-footer-note">
            <p>
                Security is an ongoing practice across development and testing for Kelma.
            </p>
            <a href="ContactUs.php">Report an issue or ask a question →</a>
        </div>
    </section>
</div>

<?php require 'includes/footer.php'; ?>