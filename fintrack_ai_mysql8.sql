-- ============================================================================
-- FinTrack AI — Complete MySQL 8.0 Database Script
-- Course: Database Management System (24CSE0209), BE CSE Sem-III
-- Chitkara University Institute of Engineering & Technology, Punjab
-- ============================================================================

DROP DATABASE IF EXISTS fintrack_ai;
CREATE DATABASE fintrack_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fintrack_ai;

-- ============================================================================
-- SECTION 1: TABLE DEFINITIONS (9 NORMALIZED ENTITIES)
-- ============================================================================

CREATE TABLE users (
    user_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    currency_code CHAR(3)      NOT NULL DEFAULT 'INR',
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_currency CHECK (currency_code REGEXP '^[A-Z]{3}$')
) ENGINE=InnoDB;

CREATE TABLE accounts (
    account_id      BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id         BIGINT UNSIGNED NOT NULL,
    account_name    VARCHAR(80)     NOT NULL,
    account_type    ENUM('BANK','CASH','WALLET','CREDIT_CARD') NOT NULL,
    current_balance DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
    credit_limit    DECIMAL(14,2)   NULL,
    allow_overdraft BOOLEAN         NOT NULL DEFAULT FALSE,
    status          ENUM('ACTIVE','FROZEN','CLOSED') NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_accounts_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_accounts_user_name UNIQUE (user_id, account_name),
    CONSTRAINT chk_accounts_credit_limit CHECK (
        (account_type = 'CREDIT_CARD' AND credit_limit IS NOT NULL AND credit_limit > 0)
        OR (account_type <> 'CREDIT_CARD' AND credit_limit IS NULL)
    )
) ENGINE=InnoDB;

CREATE TABLE categories (
    category_id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT UNSIGNED NULL,
    owner_scope   BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(user_id, 0)) STORED,
    category_name VARCHAR(60)     NOT NULL,
    category_type ENUM('INCOME','EXPENSE') NOT NULL,
    icon          VARCHAR(16)     NULL,
    is_system     BOOLEAN         NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_categories_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_categories_scope UNIQUE (owner_scope, category_name, category_type)
) ENGINE=InnoDB;

CREATE TABLE bills (
    bill_id     BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    account_id  BIGINT UNSIGNED NULL,
    bill_name   VARCHAR(120)    NOT NULL,
    amount      DECIMAL(12,2)   NOT NULL,
    due_date    DATE            NOT NULL,
    frequency   ENUM('ONCE','MONTHLY','QUARTERLY','YEARLY') NOT NULL DEFAULT 'MONTHLY',
    status      ENUM('PENDING','PAID','OVERDUE','CANCELLED') NOT NULL DEFAULT 'PENDING',
    paid_at     DATETIME        NULL,
    created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bills_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_bills_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_bills_account
        FOREIGN KEY (account_id) REFERENCES accounts(account_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_bills_amount CHECK (amount > 0)
) ENGINE=InnoDB;

CREATE TABLE subscriptions (
    subscription_id   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id           BIGINT UNSIGNED NOT NULL,
    category_id       BIGINT UNSIGNED NOT NULL,
    account_id        BIGINT UNSIGNED NULL,
    service_name      VARCHAR(120)    NOT NULL,
    amount            DECIMAL(12,2)   NOT NULL,
    billing_cycle     ENUM('WEEKLY','MONTHLY','QUARTERLY','YEARLY') NOT NULL DEFAULT 'MONTHLY',
    next_renewal_date DATE            NOT NULL,
    last_used_date    DATE            NULL,
    status            ENUM('ACTIVE','PAUSED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_subs_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_subs_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_subs_account
        FOREIGN KEY (account_id) REFERENCES accounts(account_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT uq_subs_user_service UNIQUE (user_id, service_name),
    CONSTRAINT chk_subs_amount CHECK (amount > 0)
) ENGINE=InnoDB;

CREATE TABLE transactions (
    tx_id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    account_id        BIGINT UNSIGNED NOT NULL,
    category_id       BIGINT UNSIGNED NULL,
    bill_id           BIGINT UNSIGNED NULL,
    subscription_id   BIGINT UNSIGNED NULL,
    tx_type           ENUM('INCOME','EXPENSE','TRANSFER_IN','TRANSFER_OUT') NOT NULL,
    amount            DECIMAL(12,2)   NOT NULL,
    merchant          VARCHAR(120)    NOT NULL,
    tx_date           DATE            NOT NULL,
    notes             VARCHAR(255)    NULL,
    transfer_group_id CHAR(36)        NULL,
    idempotency_key   VARCHAR(64)     NULL,
    created_at        TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tx_account
        FOREIGN KEY (account_id) REFERENCES accounts(account_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_tx_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_tx_bill
        FOREIGN KEY (bill_id) REFERENCES bills(bill_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_tx_subscription
        FOREIGN KEY (subscription_id) REFERENCES subscriptions(subscription_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT uq_tx_idempotency UNIQUE (account_id, idempotency_key),
    CONSTRAINT chk_tx_amount CHECK (amount > 0),
    CONSTRAINT chk_tx_category_rule CHECK (
        (tx_type IN ('INCOME','EXPENSE') AND category_id IS NOT NULL AND transfer_group_id IS NULL)
        OR
        (tx_type IN ('TRANSFER_IN','TRANSFER_OUT') AND category_id IS NULL AND transfer_group_id IS NOT NULL)
    ),
    CONSTRAINT chk_tx_bill_sub_mutex CHECK (NOT (bill_id IS NOT NULL AND subscription_id IS NOT NULL)),
    INDEX idx_tx_account_date (account_id, tx_date),
    INDEX idx_tx_cat_date (category_id, tx_date),
    INDEX idx_tx_transfer_group (transfer_group_id)
) ENGINE=InnoDB;

CREATE TABLE budgets (
    budget_id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id             BIGINT UNSIGNED NOT NULL,
    category_id         BIGINT UNSIGNED NOT NULL,
    budget_month        DATE            NOT NULL,
    limit_amount        DECIMAL(12,2)   NOT NULL,
    alert_threshold_pct TINYINT UNSIGNED NOT NULL DEFAULT 80,
    enforcement         ENUM('WARN','BLOCK') NOT NULL DEFAULT 'WARN',
    created_at          TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_budgets_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_budgets_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT uq_budgets_user_cat_month UNIQUE (user_id, category_id, budget_month),
    CONSTRAINT chk_budgets_month_first CHECK (DAY(budget_month) = 1),
    CONSTRAINT chk_budgets_limit CHECK (limit_amount > 0),
    CONSTRAINT chk_budgets_threshold CHECK (alert_threshold_pct BETWEEN 1 AND 100)
) ENGINE=InnoDB;

CREATE TABLE alerts (
    alert_id       BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id        BIGINT UNSIGNED NOT NULL,
    alert_type     ENUM('OVER_BUDGET','BUDGET_WARNING','BILL_DUE','BILL_OVERDUE',
                        'UNUSED_SUBSCRIPTION','LOW_BALANCE','HEALTH_DROP') NOT NULL,
    severity       ENUM('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    title          VARCHAR(120)    NOT NULL,
    message        VARCHAR(500)    NOT NULL,
    reference_type ENUM('TRANSACTION','BUDGET','BILL','SUBSCRIPTION','ACCOUNT','HEALTH') NOT NULL,
    reference_id   BIGINT UNSIGNED NOT NULL,
    alert_date     DATE            NOT NULL,
    is_read        BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_alerts_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_alerts_dedup UNIQUE (user_id, alert_type, reference_type, reference_id, alert_date),
    INDEX idx_alerts_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB;

CREATE TABLE financial_health_log (
    log_id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id        BIGINT UNSIGNED NOT NULL,
    score_month    DATE            NOT NULL,
    health_score   TINYINT UNSIGNED NOT NULL,
    total_income   DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
    total_expenses DECIMAL(14,2)   NOT NULL DEFAULT 0.00,
    savings_rate   DECIMAL(6,2)    GENERATED ALWAYS AS (
        CASE
            WHEN total_income > 0 THEN ROUND(GREATEST(-100.00, ((total_income - total_expenses) / total_income) * 100), 2)
            ELSE 0.00
        END
    ) VIRTUAL,
    computed_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_health_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_health_user_month UNIQUE (user_id, score_month),
    CONSTRAINT chk_health_month_first CHECK (DAY(score_month) = 1),
    CONSTRAINT chk_health_score_range CHECK (health_score BETWEEN 5 AND 100),
    CONSTRAINT chk_health_nonneg CHECK (total_income >= 0 AND total_expenses >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- SECTION 2: TRIGGERS, FUNCTIONS & STORED PROCEDURES
-- ============================================================================

DELIMITER //

CREATE TRIGGER trg_accounts_before_update
BEFORE UPDATE ON accounts
FOR EACH ROW
BEGIN
    IF NEW.account_type = 'CREDIT_CARD' THEN
        IF NEW.current_balance < -COALESCE(NEW.credit_limit, 0.00) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Transaction rejected: credit card limit exceeded.';
        END IF;
    ELSEIF NEW.allow_overdraft = FALSE AND NEW.current_balance < 0.00 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Transaction rejected: insufficient balance (overdraft disabled).';
    END IF;
END //

CREATE TRIGGER trg_tx_before_insert
BEFORE INSERT ON transactions
FOR EACH ROW
BEGIN
    DECLARE v_acc_user_id  BIGINT UNSIGNED;
    DECLARE v_acc_status   VARCHAR(20);
    DECLARE v_cat_type     VARCHAR(20);
    DECLARE v_cat_user_id  BIGINT UNSIGNED;
    DECLARE v_bill_user_id BIGINT UNSIGNED;
    DECLARE v_sub_user_id  BIGINT UNSIGNED;
    DECLARE v_limit        DECIMAL(12,2);
    DECLARE v_enforcement  VARCHAR(10);
    DECLARE v_spent        DECIMAL(12,2) DEFAULT 0.00;
    DECLARE v_month_start  DATE;

    SELECT user_id, status INTO v_acc_user_id, v_acc_status
      FROM accounts WHERE account_id = NEW.account_id;

    IF v_acc_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Account is not ACTIVE.';
    END IF;

    IF NEW.category_id IS NOT NULL THEN
        SELECT category_type, user_id INTO v_cat_type, v_cat_user_id
          FROM categories WHERE category_id = NEW.category_id;

        IF v_cat_user_id IS NOT NULL AND v_cat_user_id <> v_acc_user_id THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category belongs to a different user.';
        END IF;
        IF v_cat_type <> NEW.tx_type THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Category type must match transaction type.';
        END IF;
    END IF;

    IF NEW.bill_id IS NOT NULL THEN
        SELECT user_id INTO v_bill_user_id FROM bills WHERE bill_id = NEW.bill_id;
        IF v_bill_user_id <> v_acc_user_id THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bill belongs to a different user.';
        END IF;
    END IF;

    IF NEW.subscription_id IS NOT NULL THEN
        SELECT user_id INTO v_sub_user_id FROM subscriptions WHERE subscription_id = NEW.subscription_id;
        IF v_sub_user_id <> v_acc_user_id THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Subscription belongs to a different user.';
        END IF;
    END IF;

    IF NEW.tx_type = 'EXPENSE' THEN
        SET v_month_start = DATE_FORMAT(NEW.tx_date, '%Y-%m-01');
        SELECT limit_amount, enforcement INTO v_limit, v_enforcement
          FROM budgets
         WHERE user_id = v_acc_user_id
           AND category_id = NEW.category_id
           AND budget_month = v_month_start
         LIMIT 1;

        IF v_limit IS NOT NULL AND v_enforcement = 'BLOCK' THEN
            SELECT COALESCE(SUM(t.amount), 0.00) INTO v_spent
              FROM transactions t
              JOIN accounts a ON a.account_id = t.account_id
             WHERE a.user_id = v_acc_user_id
               AND t.category_id = NEW.category_id
               AND t.tx_type = 'EXPENSE'
               AND t.tx_date >= v_month_start
               AND t.tx_date < DATE_ADD(v_month_start, INTERVAL 1 MONTH);

            IF (v_spent + NEW.amount) > v_limit THEN
                SIGNAL SQLSTATE '45000'
                    SET MESSAGE_TEXT = 'Blocked: expense exceeds strict category monthly budget.';
            END IF;
        END IF;
    END IF;
END //

CREATE TRIGGER trg_tx_before_update
BEFORE UPDATE ON transactions
FOR EACH ROW
BEGIN
    DECLARE v_acc_user_id BIGINT UNSIGNED;
    DECLARE v_limit       DECIMAL(12,2);
    DECLARE v_enforcement VARCHAR(10);
    DECLARE v_spent       DECIMAL(12,2) DEFAULT 0.00;
    DECLARE v_month_start DATE;

    IF NEW.tx_type = 'EXPENSE' THEN
        SELECT user_id INTO v_acc_user_id FROM accounts WHERE account_id = NEW.account_id;
        SET v_month_start = DATE_FORMAT(NEW.tx_date, '%Y-%m-01');

        SELECT limit_amount, enforcement INTO v_limit, v_enforcement
          FROM budgets
         WHERE user_id = v_acc_user_id
           AND category_id = NEW.category_id
           AND budget_month = v_month_start
         LIMIT 1;

        IF v_limit IS NOT NULL AND v_enforcement = 'BLOCK' THEN
            SELECT COALESCE(SUM(t.amount), 0.00) INTO v_spent
              FROM transactions t
              JOIN accounts a ON a.account_id = t.account_id
             WHERE a.user_id = v_acc_user_id
               AND t.category_id = NEW.category_id
               AND t.tx_type = 'EXPENSE'
               AND t.tx_id <> OLD.tx_id
               AND t.tx_date >= v_month_start
               AND t.tx_date < DATE_ADD(v_month_start, INTERVAL 1 MONTH);

            IF (v_spent + NEW.amount) > v_limit THEN
                SIGNAL SQLSTATE '45000'
                    SET MESSAGE_TEXT = 'Blocked: updated expense exceeds strict category monthly budget.';
            END IF;
        END IF;
    END IF;
END //

CREATE TRIGGER trg_tx_after_insert
AFTER INSERT ON transactions
FOR EACH ROW
BEGIN
    DECLARE v_user_id     BIGINT UNSIGNED;
    DECLARE v_budget_id   BIGINT UNSIGNED;
    DECLARE v_limit       DECIMAL(12,2);
    DECLARE v_thresh_pct  TINYINT UNSIGNED;
    DECLARE v_enforcement VARCHAR(10);
    DECLARE v_spent       DECIMAL(12,2) DEFAULT 0.00;
    DECLARE v_month_start DATE;
    DECLARE v_msg         VARCHAR(500);

    IF NEW.tx_type IN ('INCOME', 'TRANSFER_IN') THEN
        UPDATE accounts SET current_balance = current_balance + NEW.amount
         WHERE account_id = NEW.account_id;
    ELSE
        UPDATE accounts SET current_balance = current_balance - NEW.amount
         WHERE account_id = NEW.account_id;
    END IF;

    IF NEW.tx_type = 'EXPENSE' THEN
        SELECT user_id INTO v_user_id FROM accounts WHERE account_id = NEW.account_id;
        SET v_month_start = DATE_FORMAT(NEW.tx_date, '%Y-%m-01');

        SELECT budget_id, limit_amount, alert_threshold_pct, enforcement
          INTO v_budget_id, v_limit, v_thresh_pct, v_enforcement
          FROM budgets
         WHERE user_id = v_user_id
           AND category_id = NEW.category_id
           AND budget_month = v_month_start
         LIMIT 1;

        IF v_budget_id IS NOT NULL THEN
            SELECT COALESCE(SUM(t.amount), 0.00) INTO v_spent
              FROM transactions t
              JOIN accounts a ON a.account_id = t.account_id
             WHERE a.user_id = v_user_id
               AND t.category_id = NEW.category_id
               AND t.tx_type = 'EXPENSE'
               AND t.tx_date >= v_month_start
               AND t.tx_date < DATE_ADD(v_month_start, INTERVAL 1 MONTH);

            IF v_spent > v_limit AND v_enforcement = 'WARN' THEN
                SET v_msg = CONCAT('Monthly spend ₹', v_spent, ' exceeded budget limit ₹', v_limit);
                INSERT INTO alerts (user_id, alert_type, severity, title, message, reference_type, reference_id, alert_date)
                VALUES (v_user_id, 'OVER_BUDGET', 'HIGH', 'Category Budget Exceeded', v_msg, 'BUDGET', v_budget_id, NEW.tx_date)
                ON DUPLICATE KEY UPDATE message = v_msg, severity = 'HIGH';
            ELSEIF (v_spent / v_limit) * 100 >= v_thresh_pct THEN
                SET v_msg = CONCAT('Monthly spend ₹', v_spent, ' reached ', ROUND((v_spent / v_limit) * 100, 1), '% of ₹', v_limit, ' budget');
                INSERT INTO alerts (user_id, alert_type, severity, title, message, reference_type, reference_id, alert_date)
                VALUES (v_user_id, 'BUDGET_WARNING', 'MEDIUM', 'Budget Threshold Reached', v_msg, 'BUDGET', v_budget_id, NEW.tx_date)
                ON DUPLICATE KEY UPDATE message = v_msg;
            END IF;
        END IF;
    END IF;
END //

CREATE TRIGGER trg_tx_after_update
AFTER UPDATE ON transactions
FOR EACH ROW
BEGIN
    IF OLD.tx_type IN ('INCOME', 'TRANSFER_IN') THEN
        UPDATE accounts SET current_balance = current_balance - OLD.amount
         WHERE account_id = OLD.account_id;
    ELSE
        UPDATE accounts SET current_balance = current_balance + OLD.amount
         WHERE account_id = OLD.account_id;
    END IF;

    IF NEW.tx_type IN ('INCOME', 'TRANSFER_IN') THEN
        UPDATE accounts SET current_balance = current_balance + NEW.amount
         WHERE account_id = NEW.account_id;
    ELSE
        UPDATE accounts SET current_balance = current_balance - NEW.amount
         WHERE account_id = NEW.account_id;
    END IF;
END //

CREATE TRIGGER trg_tx_after_delete
AFTER DELETE ON transactions
FOR EACH ROW
BEGIN
    IF OLD.tx_type IN ('INCOME', 'TRANSFER_IN') THEN
        UPDATE accounts SET current_balance = current_balance - OLD.amount
         WHERE account_id = OLD.account_id;
    ELSE
        UPDATE accounts SET current_balance = current_balance + OLD.amount
         WHERE account_id = OLD.account_id;
    END IF;
END //

CREATE FUNCTION fn_classify_spending(
    p_spent DECIMAL(12,2),
    p_limit DECIMAL(12,2)
)
RETURNS VARCHAR(20)
DETERMINISTIC
BEGIN
    DECLARE v_pct DECIMAL(7,2);

    IF p_spent <= 0 THEN
        RETURN 'NONE';
    ELSEIF p_limit IS NOT NULL AND p_limit > 0 THEN
        SET v_pct = (p_spent / p_limit) * 100;
        RETURN CASE
            WHEN v_pct > 100.00 THEN 'OVER_BUDGET'
            WHEN v_pct > 85.00  THEN 'HIGH'
            WHEN v_pct >= 50.00 THEN 'MEDIUM'
            ELSE 'LOW'
        END;
    ELSE
        RETURN CASE
            WHEN p_spent > 5000.00  THEN 'HIGH'
            WHEN p_spent >= 2000.00 THEN 'MEDIUM'
            ELSE 'LOW'
        END;
    END IF;
END //

CREATE FUNCTION fn_calc_health_score(
    p_user_id BIGINT UNSIGNED,
    p_year    INT,
    p_month   TINYINT
)
RETURNS TINYINT UNSIGNED
READS SQL DATA
BEGIN
    DECLARE v_start        DATE;
    DECLARE v_end          DATE;
    DECLARE v_income       DECIMAL(14,2) DEFAULT 0.00;
    DECLARE v_expenses     DECIMAL(14,2) DEFAULT 0.00;
    DECLARE v_overdue_cnt  INT DEFAULT 0;
    DECLARE v_breach_cnt   INT DEFAULT 0;
    DECLARE v_base_score   DECIMAL(7,2) DEFAULT 50.00;
    DECLARE v_final_score  INT;

    SET v_start = STR_TO_DATE(CONCAT(p_year, '-', LPAD(p_month, 2, '0'), '-01'), '%Y-%m-%d');
    SET v_end   = DATE_ADD(v_start, INTERVAL 1 MONTH);

    SELECT
        COALESCE(SUM(CASE WHEN t.tx_type = 'INCOME'  THEN t.amount ELSE 0 END), 0.00),
        COALESCE(SUM(CASE WHEN t.tx_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0.00)
      INTO v_income, v_expenses
      FROM transactions t
      JOIN accounts a ON a.account_id = t.account_id
     WHERE a.user_id = p_user_id
       AND t.tx_date >= v_start
       AND t.tx_date < v_end;

    IF v_income > 0 THEN
        SET v_base_score = 50.00 + (((v_income - v_expenses) / v_income) * 50.00);
    ELSEIF v_expenses > 0 THEN
        SET v_base_score = 10.00;
    ELSE
        SET v_base_score = 50.00;
    END IF;

    SELECT COUNT(*) INTO v_overdue_cnt
      FROM bills
     WHERE user_id = p_user_id AND status = 'OVERDUE';

    SELECT COUNT(*) INTO v_breach_cnt
      FROM (
          SELECT b.budget_id
            FROM budgets b
            JOIN transactions t ON t.category_id = b.category_id
            JOIN accounts a ON a.account_id = t.account_id AND a.user_id = b.user_id
           WHERE b.user_id = p_user_id
             AND b.budget_month = v_start
             AND t.tx_type = 'EXPENSE'
             AND t.tx_date >= v_start
             AND t.tx_date < v_end
           GROUP BY b.budget_id, b.limit_amount
          HAVING SUM(t.amount) > b.limit_amount
      ) AS breached;

    SET v_final_score = ROUND(v_base_score)
                      - LEAST(v_overdue_cnt * 5, 15)
                      - LEAST(v_breach_cnt * 5, 15);

    RETURN LEAST(GREATEST(v_final_score, 5), 100);
END //

CREATE PROCEDURE sp_monthly_spending_summary(
    IN p_user_id BIGINT UNSIGNED,
    IN p_year    INT,
    IN p_month   TINYINT
)
BEGIN
    DECLARE v_exists INT DEFAULT 0;
    DECLARE v_start  DATE;
    DECLARE v_end    DATE;

    SELECT COUNT(*) INTO v_exists FROM users WHERE user_id = p_user_id;
    IF v_exists = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User not found.';
    END IF;

    SET v_start = STR_TO_DATE(CONCAT(p_year, '-', LPAD(p_month, 2, '0'), '-01'), '%Y-%m-%d');
    SET v_end   = DATE_ADD(v_start, INTERVAL 1 MONTH);

    SELECT
        c.category_name,
        COUNT(t.tx_id) AS tx_count,
        COALESCE(SUM(t.amount), 0.00) AS total_spent,
        b.limit_amount AS budget_limit,
        CASE WHEN b.limit_amount IS NOT NULL
             THEN b.limit_amount - COALESCE(SUM(t.amount), 0.00)
             ELSE NULL END AS remaining_budget,
        fn_classify_spending(COALESCE(SUM(t.amount), 0.00), b.limit_amount) AS spending_level
    FROM transactions t
    JOIN accounts a   ON a.account_id = t.account_id
    JOIN categories c ON c.category_id = t.category_id
    LEFT JOIN budgets b
      ON b.user_id = a.user_id
     AND b.category_id = c.category_id
     AND b.budget_month = v_start
    WHERE a.user_id = p_user_id
      AND t.tx_type = 'EXPENSE'
      AND t.tx_date >= v_start
      AND t.tx_date < v_end
    GROUP BY c.category_id, c.category_name, b.limit_amount
    ORDER BY total_spent DESC;

    SELECT
        COALESCE(SUM(CASE WHEN t.tx_type = 'INCOME'  THEN t.amount ELSE 0 END), 0.00) AS total_income,
        COALESCE(SUM(CASE WHEN t.tx_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0.00) AS total_expenses,
        COALESCE(SUM(CASE WHEN t.tx_type = 'INCOME'  THEN t.amount ELSE 0 END), 0.00)
          - COALESCE(SUM(CASE WHEN t.tx_type = 'EXPENSE' THEN t.amount ELSE 0 END), 0.00) AS net_savings,
        fn_calc_health_score(p_user_id, p_year, p_month) AS health_score
    FROM transactions t
    JOIN accounts a ON a.account_id = t.account_id
    WHERE a.user_id = p_user_id
      AND t.tx_date >= v_start
      AND t.tx_date < v_end;
END //

CREATE PROCEDURE sp_process_due_bills(
    OUT p_processed_count INT
)
BEGIN
    DECLARE v_done       BOOLEAN DEFAULT FALSE;
    DECLARE v_bill_id    BIGINT UNSIGNED;
    DECLARE v_user_id    BIGINT UNSIGNED;
    DECLARE v_bill_name  VARCHAR(120);
    DECLARE v_amount     DECIMAL(12,2);
    DECLARE v_due_date   DATE;
    DECLARE v_alert_type VARCHAR(30);
    DECLARE v_severity   VARCHAR(15);
    DECLARE v_title      VARCHAR(120);
    DECLARE v_msg        VARCHAR(500);

    DECLARE cur_due_bills CURSOR FOR
        SELECT bill_id, user_id, bill_name, amount, due_date
          FROM bills
         WHERE status IN ('PENDING', 'OVERDUE')
           AND due_date <= DATE_ADD(CURDATE(), INTERVAL 3 DAY);

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    SET p_processed_count = 0;

    OPEN cur_due_bills;
    bill_loop: LOOP
        FETCH cur_due_bills INTO v_bill_id, v_user_id, v_bill_name, v_amount, v_due_date;
        IF v_done THEN
            LEAVE bill_loop;
        END IF;

        IF v_due_date < CURDATE() THEN
            UPDATE bills SET status = 'OVERDUE' WHERE bill_id = v_bill_id AND status = 'PENDING';
            SET v_alert_type = 'BILL_OVERDUE';
            SET v_severity   = 'HIGH';
            SET v_title      = CONCAT('Overdue Bill: ', v_bill_name);
            SET v_msg        = CONCAT(v_bill_name, ' of ₹', v_amount, ' was due on ', v_due_date);
        ELSE
            SET v_alert_type = 'BILL_DUE';
            SET v_severity   = 'MEDIUM';
            SET v_title      = CONCAT('Upcoming Bill: ', v_bill_name);
            SET v_msg        = CONCAT(v_bill_name, ' of ₹', v_amount, ' is due on ', v_due_date);
        END IF;

        INSERT INTO alerts (user_id, alert_type, severity, title, message, reference_type, reference_id, alert_date)
        VALUES (v_user_id, v_alert_type, v_severity, v_title, v_msg, 'BILL', v_bill_id, CURDATE())
        ON DUPLICATE KEY UPDATE message = v_msg, severity = v_severity;

        SET p_processed_count = p_processed_count + 1;
    END LOOP;
    CLOSE cur_due_bills;
END //

CREATE PROCEDURE sp_transfer_funds(
    IN  p_from_account_id   BIGINT UNSIGNED,
    IN  p_to_account_id     BIGINT UNSIGNED,
    IN  p_amount            DECIMAL(12,2),
    IN  p_notes             VARCHAR(255),
    OUT p_transfer_group_id CHAR(36),
    OUT p_status_msg        VARCHAR(255)
)
BEGIN
    DECLARE v_first_id   BIGINT UNSIGNED;
    DECLARE v_second_id  BIGINT UNSIGNED;
    DECLARE v_lock_uid   BIGINT UNSIGNED;
    DECLARE v_from_uid   BIGINT UNSIGNED;
    DECLARE v_to_uid     BIGINT UNSIGNED;
    DECLARE v_from_bal   DECIMAL(14,2);
    DECLARE v_from_od    BOOLEAN;
    DECLARE v_from_stat  VARCHAR(20);
    DECLARE v_to_stat    VARCHAR(20);
    DECLARE v_err_msg    TEXT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_err_msg = MESSAGE_TEXT;
        ROLLBACK;
        SET p_transfer_group_id = NULL;
        SET p_status_msg = CONCAT('ROLLED BACK: ', COALESCE(v_err_msg, 'Unexpected transfer error'));
    END;

    IF p_from_account_id = p_to_account_id THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Source and destination accounts must differ.';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Transfer amount must be positive.';
    END IF;

    START TRANSACTION;

    SET v_first_id  = LEAST(p_from_account_id, p_to_account_id);
    SET v_second_id = GREATEST(p_from_account_id, p_to_account_id);

    SELECT user_id INTO v_lock_uid FROM accounts WHERE account_id = v_first_id  FOR UPDATE;
    SELECT user_id INTO v_lock_uid FROM accounts WHERE account_id = v_second_id FOR UPDATE;

    SELECT user_id, current_balance, allow_overdraft, status
      INTO v_from_uid, v_from_bal, v_from_od, v_from_stat
      FROM accounts WHERE account_id = p_from_account_id;

    SELECT user_id, status
      INTO v_to_uid, v_to_stat
      FROM accounts WHERE account_id = p_to_account_id;

    IF v_from_uid IS NULL OR v_to_uid IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'One or both accounts do not exist.';
    END IF;
    IF v_from_uid <> v_to_uid THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Cross-user transfers are not permitted.';
    END IF;
    IF v_from_stat <> 'ACTIVE' OR v_to_stat <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Both accounts must be ACTIVE.';
    END IF;
    IF v_from_od = FALSE AND v_from_bal < p_amount THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient funds in source account.';
    END IF;

    SET p_transfer_group_id = UUID();

    INSERT INTO transactions (account_id, category_id, tx_type, amount, merchant, tx_date, notes, transfer_group_id)
    VALUES
        (p_from_account_id, NULL, 'TRANSFER_OUT', p_amount, CONCAT('Transfer to Account #', p_to_account_id),   CURDATE(), p_notes, p_transfer_group_id),
        (p_to_account_id,   NULL, 'TRANSFER_IN',  p_amount, CONCAT('Transfer from Account #', p_from_account_id), CURDATE(), p_notes, p_transfer_group_id);

    COMMIT;
    SET p_status_msg = CONCAT('SUCCESS: Transferred ₹', p_amount);
END //

CREATE PROCEDURE sp_classify_user_spending(
    IN p_user_id BIGINT UNSIGNED,
    IN p_year    INT,
    IN p_month   TINYINT
)
BEGIN
    DECLARE v_done       BOOLEAN DEFAULT FALSE;
    DECLARE v_cat_name   VARCHAR(60);
    DECLARE v_spent      DECIMAL(12,2);
    DECLARE v_limit      DECIMAL(12,2);
    DECLARE v_tier       VARCHAR(20);
    DECLARE v_advice     VARCHAR(120);
    DECLARE v_start      DATE;
    DECLARE v_end        DATE;

    DECLARE cur_cat CURSOR FOR
        SELECT c.category_name, COALESCE(SUM(t.amount), 0.00) AS spent, b.limit_amount
          FROM transactions t
          JOIN accounts a   ON a.account_id = t.account_id
          JOIN categories c ON c.category_id = t.category_id
          LEFT JOIN budgets b
            ON b.user_id = a.user_id AND b.category_id = c.category_id AND b.budget_month = v_start
         WHERE a.user_id = p_user_id
           AND t.tx_type = 'EXPENSE'
           AND t.tx_date >= v_start
           AND t.tx_date < v_end
         GROUP BY c.category_id, c.category_name, b.limit_amount;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    SET v_start = STR_TO_DATE(CONCAT(p_year, '-', LPAD(p_month, 2, '0'), '-01'), '%Y-%m-%d');
    SET v_end   = DATE_ADD(v_start, INTERVAL 1 MONTH);

    DROP TEMPORARY TABLE IF EXISTS tmp_spending_classification;
    CREATE TEMPORARY TABLE tmp_spending_classification (
        category_name VARCHAR(60),
        spent_amount  DECIMAL(12,2),
        budget_limit  DECIMAL(12,2),
        tier          VARCHAR(20),
        advice        VARCHAR(120)
    );

    OPEN cur_cat;
    cat_loop: LOOP
        FETCH cur_cat INTO v_cat_name, v_spent, v_limit;
        IF v_done THEN
            LEAVE cat_loop;
        END IF;

        SET v_tier = fn_classify_spending(v_spent, v_limit);

        CASE v_tier
            WHEN 'OVER_BUDGET' THEN SET v_advice = 'Immediate freeze recommended — budget exceeded.';
            WHEN 'HIGH'        THEN SET v_advice = 'Near limit — curb discretionary spend.';
            WHEN 'MEDIUM'      THEN SET v_advice = 'Moderate pace — monitor through month-end.';
            ELSE                    SET v_advice = 'Healthy low spending.';
        END CASE;

        INSERT INTO tmp_spending_classification VALUES (v_cat_name, v_spent, v_limit, v_tier, v_advice);
    END LOOP;
    CLOSE cur_cat;

    SELECT * FROM tmp_spending_classification ORDER BY spent_amount DESC;
    DROP TEMPORARY TABLE IF EXISTS tmp_spending_classification;
END //

CREATE PROCEDURE sp_record_expense_safe(
    IN  p_account_id  BIGINT UNSIGNED,
    IN  p_category_id BIGINT UNSIGNED,
    IN  p_amount      DECIMAL(12,2),
    IN  p_merchant    VARCHAR(120),
    IN  p_tx_date     DATE,
    OUT p_result      VARCHAR(255)
)
BEGIN
    DECLARE v_err TEXT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 v_err = MESSAGE_TEXT;
        SET p_result = CONCAT('REJECTED: ', COALESCE(v_err, 'Insert failed'));
    END;

    INSERT INTO transactions (account_id, category_id, tx_type, amount, merchant, tx_date)
    VALUES (p_account_id, p_category_id, 'EXPENSE', p_amount, p_merchant, p_tx_date);

    SET p_result = 'ACCEPTED: Expense recorded';
END //

DELIMITER ;

-- ============================================================================
-- SECTION 3: SAMPLE SEED DATA (>= 5 ROWS PER MAIN TABLE)
-- ============================================================================

INSERT INTO users (full_name, email, password_hash) VALUES
('Aarav Sharma',  'helloworld@gmail.com', '$2b$10$hash_aarav'),
('Priya Verma',   'priya.verma@chitkara.edu.in', '$2b$10$hash_priya'),
('Rohan Mehta',   'rohan.mehta@gmail.com', '$2b$10$hash_rohan'),
('Ananya Gupta',  'ananya.g@gmail.com', '$2b$10$hash_ananya'),
('Kabir Malhotra','kabir.m@gmail.com', '$2b$10$hash_kabir');

INSERT INTO accounts (user_id, account_name, account_type, credit_limit, allow_overdraft) VALUES
(1, 'HDFC Savings',     'BANK',        NULL,     FALSE),
(1, 'UPI Wallet',       'WALLET',      NULL,     FALSE),
(1, 'HDFC Credit Card', 'CREDIT_CARD', 50000.00, TRUE),
(2, 'SBI Savings',      'BANK',        NULL,     FALSE),
(3, 'ICICI Salary',     'BANK',        NULL,     FALSE),
(4, 'Axis Savings',     'BANK',        NULL,     FALSE);

INSERT INTO categories (user_id, category_name, category_type, icon, is_system) VALUES
(NULL, 'Income',    'INCOME',  '💼', TRUE),
(NULL, 'Home',      'EXPENSE', '🏠', TRUE),
(NULL, 'Food',      'EXPENSE', '🍴', TRUE),
(NULL, 'Groceries', 'EXPENSE', '🥬', TRUE),
(NULL, 'Health',    'EXPENSE', '❤️', TRUE),
(NULL, 'Shopping',  'EXPENSE', '🛍️', TRUE),
(NULL, 'Fun',       'EXPENSE', '🎮', TRUE),
(NULL, 'Transport', 'EXPENSE', '🚌', TRUE),
(NULL, 'Learning',  'EXPENSE', '📚', TRUE),
(NULL, 'Bills',     'EXPENSE', '⚡', TRUE),
(1,    'Pet Care',  'EXPENSE', '🐾', FALSE);

INSERT INTO budgets (user_id, category_id, budget_month, limit_amount, alert_threshold_pct, enforcement) VALUES
(1, 2, '2026-10-01', 15000.00, 90, 'WARN'),
(1, 3, '2026-10-01',  4000.00, 80, 'WARN'),
(1, 4, '2026-10-01',  3000.00, 80, 'WARN'),
(1, 6, '2026-10-01',  1800.00, 80, 'BLOCK'),
(1, 8, '2026-10-01',  2000.00, 80, 'WARN'),
(2, 3, '2026-10-01',  3500.00, 80, 'BLOCK');

INSERT INTO bills (user_id, category_id, account_id, bill_name, amount, due_date, frequency, status) VALUES
(1, 2,  1, 'House Rent',          14539.00, '2026-10-03', 'MONTHLY', 'PAID'),
(1, 10, 1, 'Electricity (BSES)',   1850.00, DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'MONTHLY', 'PENDING'),
(1, 10, 1, 'Airtel Broadband',      999.00, DATE_ADD(CURDATE(), INTERVAL 2 DAY), 'MONTHLY', 'PENDING'),
(2, 10, 4, 'JioFiber Plan',         799.00, DATE_ADD(CURDATE(), INTERVAL 1 DAY), 'MONTHLY', 'PENDING'),
(3, 10, 5, 'Water Utility',         450.00, DATE_ADD(CURDATE(), INTERVAL 12 DAY),'MONTHLY', 'PENDING'),
(4, 2,  6, 'Hostel Maintenance',   2500.00, DATE_SUB(CURDATE(), INTERVAL 5 DAY), 'MONTHLY', 'PENDING');

INSERT INTO subscriptions (user_id, category_id, account_id, service_name, amount, billing_cycle, next_renewal_date, last_used_date, status) VALUES
(1, 7, 3, 'JioCinema Premium',  149.00, 'MONTHLY', '2026-10-14', '2026-10-10', 'ACTIVE'),
(1, 5, 1, 'Cult.fit Gym',      1499.00, 'MONTHLY', '2026-10-02', '2026-10-20', 'ACTIVE'),
(1, 7, 3, 'Hotstar Super',      299.00, 'MONTHLY', '2026-10-28', '2026-09-01', 'ACTIVE'),
(2, 9, 4, 'Coursera Plus',     1200.00, 'MONTHLY', '2026-11-01', '2026-10-18', 'ACTIVE'),
(3, 7, 5, 'Spotify Duo',        149.00, 'MONTHLY', '2026-10-25', '2026-10-24', 'ACTIVE'),
(4, 7, 6, 'YouTube Premium',    129.00, 'MONTHLY', '2026-11-05', '2026-10-22', 'ACTIVE');

INSERT INTO transactions (account_id, category_id, bill_id, tx_type, amount, merchant, tx_date, idempotency_key) VALUES
(1, 1,  NULL, 'INCOME',  45000.00, 'Monthly Salary',        '2026-09-01', 'sal-2026-09'),
(1, 1,  NULL, 'INCOME',  45000.00, 'Monthly Salary',        '2026-10-01', 'sal-2026-10'),
(2, 1,  NULL, 'INCOME',   8000.00, 'Freelance Design',      '2026-10-02', 'free-2026-10'),
(4, 1,  NULL, 'INCOME',  32000.00, 'Internship Stipend',    '2026-10-01', 'stip-u2-10'),
(5, 1,  NULL, 'INCOME',  60000.00, 'TechCorp Salary',       '2026-10-01', 'sal-u3-10'),
(6, 1,  NULL, 'INCOME',  25000.00, 'Scholarship & PartTime','2026-10-01', 'inc-u4-10'),
(1, 2,  1,    'EXPENSE', 14539.00, 'House Rent',            '2026-10-03', 'rent-2026-10'),
(2, 3,  NULL, 'EXPENSE',  3890.00, 'Swiggy & Dining',       '2026-10-12', 'food-2026-10-12'),
(1, 4,  NULL, 'EXPENSE',  2300.00, 'BigBasket Groceries',   '2026-10-15', 'groc-2026-10-15'),
(1, 5,  NULL, 'EXPENSE',  1819.00, 'Apollo Pharmacy & Gym', '2026-10-18', 'hlth-2026-10-18'),
(1, 6,  NULL, 'EXPENSE',  1630.00, 'Zara & Shopping',       '2026-10-20', 'shop-2026-10-20'),
(3, 7,  NULL, 'EXPENSE',  1627.00, 'Netflix & Movie Night', '2026-10-21', 'fun-2026-10-21'),
(2, 8,  NULL, 'EXPENSE',  1310.00, 'Uber & Transport',      '2026-10-22', 'trns-2026-10-22'),
(1, 9,  NULL, 'EXPENSE',   390.00, 'Udemy Course',          '2026-10-24', 'lrn-2026-10-24'),
(4, 3,  NULL, 'EXPENSE',  1400.00, 'Campus Cafeteria',      '2026-10-14', 'food-u2-10-14');

INSERT INTO alerts (user_id, alert_type, severity, title, message, reference_type, reference_id, alert_date) VALUES
(1, 'UNUSED_SUBSCRIPTION', 'LOW',    'Unused Subscription', 'Hotstar Super not opened in 40+ days.', 'SUBSCRIPTION', 3, '2026-10-25'),
(2, 'LOW_BALANCE',         'MEDIUM', 'Low Balance Watch',   'SBI Savings below ₹35,000 target.',     'ACCOUNT',      4, '2026-10-20'),
(3, 'HEALTH_DROP',         'LOW',    'Health Score Stable', 'Health score steady at 95/100.',        'HEALTH',       3, '2026-10-20'),
(4, 'BILL_OVERDUE',        'HIGH',   'Hostel Dues Pending', 'Hostel maintenance payment overdue.',   'BILL',         6, '2026-10-21');

INSERT INTO financial_health_log (user_id, score_month, health_score, total_income, total_expenses) VALUES
(1, '2026-09-01', 74, 45000.00, 21500.00),
(1, '2026-10-01', fn_calc_health_score(1, 2026, 10), 53000.00, 27505.00),
(2, '2026-10-01', fn_calc_health_score(2, 2026, 10), 32000.00,  1400.00),
(3, '2026-10-01', fn_calc_health_score(3, 2026, 10), 60000.00,     0.00),
(4, '2026-10-01', fn_calc_health_score(4, 2026, 10), 25000.00,     0.00);

-- ============================================================================
-- SECTION 4: VERIFICATION TEST QUERIES (ALL 7 USE CASES)
-- ============================================================================

SELECT account_id, account_name, current_balance FROM accounts WHERE user_id = 1;

CALL sp_record_expense_safe(2, 3, 300.00, 'Chai & Snacks', '2026-10-25', @res_warn);
SELECT @res_warn AS warn_test_result;

CALL sp_record_expense_safe(1, 6, 500.00, 'Amazon Order', '2026-10-25', @res_block);
SELECT @res_block AS block_test_result;

CALL sp_monthly_spending_summary(1, 2026, 10);

SELECT user_id, full_name, fn_calc_health_score(user_id, 2026, 10) AS oct_health_score FROM users;

CALL sp_process_due_bills(@bill_alerts_cnt);
SELECT @bill_alerts_cnt AS processed_bills;
SELECT bill_id, bill_name, due_date, status FROM bills;
SELECT alert_type, severity, title, message FROM alerts WHERE reference_type = 'BILL';

CALL sp_transfer_funds(1, 2, 1500.00, 'Monthly UPI top-up', @tx_grp, @tx_stat);
SELECT @tx_grp AS transfer_group_id, @tx_stat AS transfer_status;
SELECT account_id, account_name, current_balance FROM accounts WHERE account_id IN (1, 2);

CALL sp_transfer_funds(2, 1, 999999.00, 'Overdraw test', @tx_grp2, @tx_stat2);
SELECT @tx_grp2 AS failed_transfer_group, @tx_stat2 AS failed_transfer_status;
SELECT account_id, account_name, current_balance FROM accounts WHERE account_id IN (1, 2);

CALL sp_classify_user_spending(1, 2026, 10);
