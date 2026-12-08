# Hospital Management System - Database Schema

## Complete Database Schema with Relationships

### 1. Users & Authentication

```sql
CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Admin', 'Doctor', 'Nurse', 'Receptionist', 'Pharmacist', 'Lab Technician', 'Physiotherapist', 'Consultant') NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_username (username),
    INDEX idx_role (role)
);

CREATE TABLE employees (
    employee_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    name VARCHAR(100) NOT NULL,
    designation VARCHAR(50),
    department VARCHAR(50),
    mobile VARCHAR(15),
    email VARCHAR(100),
    joining_date DATE,
    salary DECIMAL(10,2),
    address TEXT,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_department (department),
    INDEX idx_designation (designation)
);
```

### 2. Patient Management

```sql
CREATE TABLE patients (
    patient_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_code VARCHAR(20) UNIQUE,
    name VARCHAR(100) NOT NULL,
    age INT,
    sex ENUM('Male', 'Female', 'Other'),
    height FLOAT COMMENT 'in cm',
    weight FLOAT COMMENT 'in kg',
    mobile VARCHAR(15) NOT NULL,
    email VARCHAR(100),
    address TEXT,
    emergency_contact VARCHAR(15),
    emergency_contact_name VARCHAR(100),
    insurance_details TEXT,
    photo_path VARCHAR(255),
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mobile (mobile),
    INDEX idx_patient_code (patient_code)
);

CREATE TABLE medical_history (
    history_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    pre_diseases TEXT,
    regular_medicines TEXT,
    allergy_medicines TEXT,
    blood_group VARCHAR(5),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE
);
```

### 3. OP (Outpatient) Management

```sql
CREATE TABLE op_records (
    op_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    doctor_id INT,
    department VARCHAR(50),
    token_number INT,
    token_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Waiting', 'In Progress', 'Completed', 'Cancelled') DEFAULT 'Waiting',
    priority ENUM('Normal', 'Emergency') DEFAULT 'Normal',
    diagnosis TEXT,
    prescription TEXT,
    next_visit_date DATE,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES employees(employee_id),
    INDEX idx_token_date (token_time),
    INDEX idx_doctor (doctor_id),
    INDEX idx_status (status)
);
```

### 4. IP (Inpatient) Management

```sql
CREATE TABLE rooms (
    room_id INT PRIMARY KEY AUTO_INCREMENT,
    room_number VARCHAR(20) UNIQUE,
    room_type ENUM('General', 'Semi-Private', 'Private', 'ICU', 'NICU', 'Emergency'),
    rent_per_day DECIMAL(10,2),
    capacity INT,
    occupied_beds INT DEFAULT 0,
    status ENUM('Available', 'Occupied', 'Maintenance') DEFAULT 'Available',
    floor_number INT,
    amenities TEXT,
    INDEX idx_room_type (room_type),
    INDEX idx_status (status)
);

CREATE TABLE ip_records (
    ip_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    doctor_id INT,
    room_id INT,
    bed_number VARCHAR(10),
    admission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    discharge_date TIMESTAMP NULL,
    status ENUM('Admitted', 'Discharged', 'Transferred', 'Deceased') DEFAULT 'Admitted',
    admission_type ENUM('Emergency', 'Planned', 'Transfer'),
    discharge_summary TEXT,
    discharge_instructions TEXT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (doctor_id) REFERENCES employees(employee_id),
    FOREIGN KEY (room_id) REFERENCES rooms(room_id),
    INDEX idx_admission_date (admission_date),
    INDEX idx_status (status)
);

CREATE TABLE ip_observations (
    observation_id INT PRIMARY KEY AUTO_INCREMENT,
    ip_id INT,
    observation_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    temperature FLOAT COMMENT 'in Fahrenheit',
    bp_systolic INT,
    bp_diastolic INT,
    pulse INT,
    spo2 INT COMMENT 'Oxygen saturation',
    respiratory_rate INT,
    blood_sugar FLOAT,
    notes TEXT,
    recorded_by INT,
    FOREIGN KEY (ip_id) REFERENCES ip_records(ip_id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES employees(employee_id),
    INDEX idx_observation_time (observation_time)
);

CREATE TABLE ip_medicines (
    medicine_id INT PRIMARY KEY AUTO_INCREMENT,
    ip_id INT,
    medicine_name VARCHAR(100),
    dosage VARCHAR(50),
    frequency VARCHAR(50),
    route VARCHAR(50) COMMENT 'Oral, IV, IM, etc.',
    start_date DATE,
    end_date DATE,
    prescribed_by INT,
    FOREIGN KEY (ip_id) REFERENCES ip_records(ip_id) ON DELETE CASCADE,
    FOREIGN KEY (prescribed_by) REFERENCES employees(employee_id)
);
```

### 5. Inventory Management

```sql
CREATE TABLE inventory (
    item_id INT PRIMARY KEY AUTO_INCREMENT,
    item_name VARCHAR(100) NOT NULL,
    category ENUM('Medicine', 'Equipment', 'Consumables', 'Surgical'),
    quantity INT DEFAULT 0,
    unit_price DECIMAL(10,2),
    supplier VARCHAR(100),
    manufacturer VARCHAR(100),
    batch_number VARCHAR(50),
    min_stock_level INT DEFAULT 10,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_item_name (item_name)
);

CREATE TABLE inventory_transactions (
    transaction_id INT PRIMARY KEY AUTO_INCREMENT,
    item_id INT,
    transaction_type ENUM('Purchase', 'Issue', 'Return', 'Adjustment'),
    quantity INT,
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    performed_by INT,
    reference_id INT COMMENT 'OP/IP ID for issue transactions',
    notes TEXT,
    FOREIGN KEY (item_id) REFERENCES inventory(item_id),
    FOREIGN KEY (performed_by) REFERENCES employees(employee_id),
    INDEX idx_transaction_date (transaction_date)
);
```

### 6. Lab & Diagnostics

```sql
CREATE TABLE lab_tests (
    test_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    test_type VARCHAR(100),
    test_category ENUM('Blood Test', 'Urine Test', 'X-Ray', 'CT Scan', 'MRI', 'Ultrasound', 'ECG', 'Other'),
    test_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Pending', 'Sample Collected', 'In Progress', 'Completed', 'Verified') DEFAULT 'Pending',
    cost DECIMAL(10,2),
    requested_by INT,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (requested_by) REFERENCES employees(employee_id),
    INDEX idx_test_date (test_date),
    INDEX idx_status (status)
);

CREATE TABLE lab_results (
    result_id INT PRIMARY KEY AUTO_INCREMENT,
    test_id INT,
    result_data TEXT,
    image_path VARCHAR(255),
    result_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    performed_by INT,
    verified_by INT,
    remarks TEXT,
    FOREIGN KEY (test_id) REFERENCES lab_tests(test_id) ON DELETE CASCADE,
    FOREIGN KEY (performed_by) REFERENCES employees(employee_id),
    FOREIGN KEY (verified_by) REFERENCES employees(employee_id)
);
```

### 7. Billing System

```sql
CREATE TABLE op_billing (
    bill_id INT PRIMARY KEY AUTO_INCREMENT,
    bill_number VARCHAR(50) UNIQUE,
    op_id INT,
    patient_id INT,
    consultation_fee DECIMAL(10,2) DEFAULT 0,
    medicine_charges DECIMAL(10,2) DEFAULT 0,
    lab_charges DECIMAL(10,2) DEFAULT 0,
    other_charges DECIMAL(10,2) DEFAULT 0,
    subtotal DECIMAL(10,2),
    discount DECIMAL(10,2) DEFAULT 0,
    discount_percentage DECIMAL(5,2) DEFAULT 0,
    cgst DECIMAL(10,2) DEFAULT 0,
    sgst DECIMAL(10,2) DEFAULT 0,
    gst_percentage DECIMAL(5,2) DEFAULT 18.00,
    grand_total DECIMAL(10,2),
    payment_mode ENUM('Cash', 'Card', 'UPI', 'Insurance', 'Credit'),
    payment_status ENUM('Paid', 'Pending', 'Partial') DEFAULT 'Paid',
    bill_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    FOREIGN KEY (op_id) REFERENCES op_records(op_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (created_by) REFERENCES employees(employee_id),
    INDEX idx_bill_date (bill_date),
    INDEX idx_bill_number (bill_number)
);

CREATE TABLE ip_billing (
    bill_id INT PRIMARY KEY AUTO_INCREMENT,
    bill_number VARCHAR(50) UNIQUE,
    ip_id INT,
    patient_id INT,
    room_charges DECIMAL(10,2) DEFAULT 0,
    medicine_charges DECIMAL(10,2) DEFAULT 0,
    lab_charges DECIMAL(10,2) DEFAULT 0,
    procedure_charges DECIMAL(10,2) DEFAULT 0,
    doctor_fee DECIMAL(10,2) DEFAULT 0,
    nursing_charges DECIMAL(10,2) DEFAULT 0,
    other_charges DECIMAL(10,2) DEFAULT 0,
    subtotal DECIMAL(10,2),
    discount DECIMAL(10,2) DEFAULT 0,
    discount_percentage DECIMAL(5,2) DEFAULT 0,
    cgst DECIMAL(10,2) DEFAULT 0,
    sgst DECIMAL(10,2) DEFAULT 0,
    gst_percentage DECIMAL(5,2) DEFAULT 18.00,
    grand_total DECIMAL(10,2),
    payment_mode ENUM('Cash', 'Card', 'UPI', 'Insurance', 'Credit'),
    payment_status ENUM('Paid', 'Pending', 'Partial') DEFAULT 'Pending',
    advance_paid DECIMAL(10,2) DEFAULT 0,
    bill_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    FOREIGN KEY (ip_id) REFERENCES ip_records(ip_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (created_by) REFERENCES employees(employee_id),
    INDEX idx_bill_date (bill_date),
    INDEX idx_bill_number (bill_number)
);
```

### 8. SMS & Notifications

```sql
CREATE TABLE sms_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    mobile VARCHAR(15),
    message TEXT,
    status ENUM('Sent', 'Failed', 'Pending') DEFAULT 'Pending',
    retry_count INT DEFAULT 0,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    error_message TEXT,
    INDEX idx_status (status),
    INDEX idx_sent_at (sent_at)
);

CREATE TABLE notifications (
    notification_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    title VARCHAR(100),
    message TEXT,
    type ENUM('Token', 'Lab Report', 'Appointment', 'Payment', 'Alert'),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_is_read (is_read)
);
```

### 9. System Logs & Audit

```sql
CREATE TABLE audit_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action VARCHAR(100),
    table_name VARCHAR(50),
    record_id INT,
    old_value TEXT,
    new_value TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    INDEX idx_created_at (created_at),
    INDEX idx_user_id (user_id)
);

CREATE TABLE system_settings (
    setting_id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(50) UNIQUE,
    setting_value TEXT,
    description TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## Sample Data Insertion

### Insert Default Admin User
```sql
-- Password: admin123 (hashed with bcrypt)
INSERT INTO users (username, password_hash, role) VALUES
('admin', '$2a$10$XqZ5vZ5vZ5vZ5vZ5vZ5vZeO5vZ5vZ5vZ5vZ5vZ5vZ5vZ5vZ5vZ5vZ', 'Admin');

INSERT INTO employees (user_id, name, designation, department, mobile, email, joining_date) VALUES
(1, 'System Administrator', 'Admin', 'Administration', '9876543210', 'admin@hospital.com', CURDATE());
```

### Insert Sample Rooms
```sql
INSERT INTO rooms (room_number, room_type, rent_per_day, capacity, floor_number) VALUES
('G101', 'General', 500.00, 4, 1),
('G102', 'General', 500.00, 4, 1),
('SP201', 'Semi-Private', 1000.00, 2, 2),
('SP202', 'Semi-Private', 1000.00, 2, 2),
('P301', 'Private', 2000.00, 1, 3),
('P302', 'Private', 2000.00, 1, 3),
('ICU401', 'ICU', 5000.00, 1, 4),
('ICU402', 'ICU', 5000.00, 1, 4);
```

### Insert Sample Inventory Items
```sql
INSERT INTO inventory (item_name, category, quantity, unit_price, supplier, min_stock_level) VALUES
('Paracetamol 500mg', 'Medicine', 1000, 2.50, 'MedSupply Co.', 100),
('Amoxicillin 250mg', 'Medicine', 500, 5.00, 'MedSupply Co.', 50),
('Surgical Gloves', 'Consumables', 2000, 10.00, 'Medical Supplies Ltd.', 200),
('Syringes 5ml', 'Consumables', 1500, 3.00, 'Medical Supplies Ltd.', 150),
('BP Monitor', 'Equipment', 10, 2500.00, 'MedTech Inc.', 2),
('Thermometer Digital', 'Equipment', 50, 150.00, 'MedTech Inc.', 10);
```

### Insert System Settings
```sql
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('hospital_name', 'City General Hospital', 'Hospital name for reports and bills'),
('hospital_address', '123 Main Street, City, State - 123456', 'Hospital address'),
('hospital_phone', '0123-4567890', 'Hospital contact number'),
('gst_number', '22AAAAA0000A1Z5', 'GST registration number'),
('default_gst_rate', '18', 'Default GST rate percentage'),
('token_prefix', 'TKN', 'Prefix for token numbers'),
('patient_id_prefix', 'PAT', 'Prefix for patient IDs'),
('bill_prefix', 'BILL', 'Prefix for bill numbers');
```

## Database Views for Reports

### Daily OP Summary View
```sql
CREATE VIEW daily_op_summary AS
SELECT 
    DATE(o.token_time) as visit_date,
    COUNT(o.op_id) as total_patients,
    e.name as doctor_name,
    o.department,
    SUM(b.grand_total) as total_revenue
FROM op_records o
LEFT JOIN op_billing b ON o.op_id = b.op_id
LEFT JOIN employees e ON o.doctor_id = e.employee_id
GROUP BY DATE(o.token_time), o.doctor_id, o.department;
```

### IP Occupancy View
```sql
CREATE VIEW ip_occupancy AS
SELECT 
    r.room_type,
    COUNT(r.room_id) as total_rooms,
    SUM(r.capacity) as total_capacity,
    SUM(r.occupied_beds) as occupied_beds,
    ROUND((SUM(r.occupied_beds) / SUM(r.capacity)) * 100, 2) as occupancy_percentage
FROM rooms r
GROUP BY r.room_type;
```

### Low Stock Alert View
```sql
CREATE VIEW low_stock_items AS
SELECT 
    item_id,
    item_name,
    category,
    quantity,
    min_stock_level,
    (min_stock_level - quantity) as shortage
FROM inventory
WHERE quantity <= min_stock_level
ORDER BY shortage DESC;
```

## Stored Procedures

### Generate Patient Code
```sql
DELIMITER //
CREATE PROCEDURE generate_patient_code(OUT new_code VARCHAR(20))
BEGIN
    DECLARE last_id INT;
    SELECT COALESCE(MAX(patient_id), 0) + 1 INTO last_id FROM patients;
    SET new_code = CONCAT('PAT', LPAD(last_id, 6, '0'));
END //
DELIMITER ;
```

### Calculate IP Bill
```sql
DELIMITER //
CREATE PROCEDURE calculate_ip_bill(IN p_ip_id INT)
BEGIN
    DECLARE v_days INT;
    DECLARE v_room_rent DECIMAL(10,2);
    DECLARE v_total DECIMAL(10,2);
    
    -- Calculate number of days
    SELECT DATEDIFF(COALESCE(discharge_date, NOW()), admission_date) INTO v_days
    FROM ip_records WHERE ip_id = p_ip_id;
    
    -- Get room rent
    SELECT r.rent_per_day INTO v_room_rent
    FROM ip_records ip
    JOIN rooms r ON ip.room_id = r.room_id
    WHERE ip.ip_id = p_ip_id;
    
    -- Calculate total room charges
    SET v_total = v_days * v_room_rent;
    
    SELECT v_total as room_charges, v_days as total_days;
END //
DELIMITER ;
```

## Indexes for Performance

```sql
-- Additional indexes for better query performance
CREATE INDEX idx_patient_name ON patients(name);
CREATE INDEX idx_op_token_time ON op_records(token_time);
CREATE INDEX idx_ip_admission_date ON ip_records(admission_date);
CREATE INDEX idx_billing_date ON op_billing(bill_date);
CREATE INDEX idx_inventory_category ON inventory(category);
```

---

**Database Size Estimation:**
- Small Hospital (50 beds): ~5-10 GB/year
- Medium Hospital (100-200 beds): ~20-50 GB/year
- Large Hospital (500+ beds): ~100+ GB/year

**Backup Strategy:**
- Daily automated backups
- Weekly full backups
- Monthly archival backups
- Retain backups for 1 year minimum
