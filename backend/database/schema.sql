-- CardFlow production schema for MySQL 8.0+
-- Official game/catalog records are intentionally separate from physical inventory.

CREATE DATABASE IF NOT EXISTS cardflow
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE cardflow;

CREATE TABLE games (
    id VARCHAR(40) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    catalog_source VARCHAR(160) NOT NULL,
    profile JSON NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

CREATE TABLE catalog_cards (
    id VARCHAR(80) PRIMARY KEY,
    game_id VARCHAR(40) NOT NULL,
    external_id VARCHAR(120) NOT NULL,
    oracle_id VARCHAR(120),
    name VARCHAR(255) NOT NULL,
    printed_name VARCHAR(255),
    set_name VARCHAR(255),
    set_code VARCHAR(40) NOT NULL,
    collector_number VARCHAR(80) NOT NULL,
    language VARCHAR(20),
    rarity VARCHAR(80),
    finish_options JSON,
    attributes JSON NOT NULL,
    image_urls JSON,
    price_data JSON,
    release_date DATE,
    source_updated_at DATETIME(6),
    imported_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_catalog_printing (game_id, external_id),
    KEY ix_catalog_lookup (game_id, name, set_code, collector_number),
    CONSTRAINT fk_catalog_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB;

CREATE TABLE storage_locations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    parent_id BIGINT UNSIGNED,
    location_code VARCHAR(120) NOT NULL UNIQUE,
    location_type ENUM('rack', 'row', 'column', 'box', 'slot', 'compartment', 'input', 'output', 'review') NOT NULL,
    label VARCHAR(160) NOT NULL,
    capacity INT UNSIGNED NOT NULL,
    occupied_count INT UNSIGNED NOT NULL DEFAULT 0,
    status ENUM('available', 'reserved', 'full', 'offline', 'error') NOT NULL DEFAULT 'available',
    coordinates JSON,
    calibration_version INT UNSIGNED NOT NULL DEFAULT 1,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_location_parent FOREIGN KEY (parent_id) REFERENCES storage_locations(id),
    CONSTRAINT ck_location_capacity CHECK (occupied_count <= capacity)
) ENGINE=InnoDB;

CREATE TABLE physical_cards (
    id CHAR(36) PRIMARY KEY,
    catalog_card_id VARCHAR(80),
    game_id VARCHAR(40) NOT NULL,
    language VARCHAR(20),
    finish VARCHAR(80),
    card_condition VARCHAR(80),
    current_location_id BIGINT UNSIGNED,
    recognition_confidence DECIMAL(5,4),
    recognition_status ENUM('confirmed', 'low_confidence', 'multiple_matches', 'unknown', 'manual_review') NOT NULL,
    original_image_path VARCHAR(1024),
    processed_image_path VARCHAR(1024),
    inventory_status ENUM('scanned', 'stored', 'reserved', 'in_transit', 'picked', 'missing', 'review') NOT NULL,
    scanned_at DATETIME(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    KEY ix_inventory_search (game_id, catalog_card_id, inventory_status),
    KEY ix_inventory_location (current_location_id),
    CONSTRAINT fk_inventory_game FOREIGN KEY (game_id) REFERENCES games(id),
    CONSTRAINT fk_inventory_catalog FOREIGN KEY (catalog_card_id) REFERENCES catalog_cards(id),
    CONSTRAINT fk_inventory_location FOREIGN KEY (current_location_id) REFERENCES storage_locations(id)
) ENGINE=InnoDB;

CREATE TABLE sort_profiles (
    id CHAR(36) PRIMARY KEY,
    game_id VARCHAR(40) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    version INT UNSIGNED NOT NULL DEFAULT 1,
    profile JSON NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_sort_profile_version (game_id, name, version),
    CONSTRAINT fk_sort_profile_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB;

CREATE TABLE jobs (
    id CHAR(36) PRIMARY KEY,
    job_type ENUM('scan', 'catalogue', 'sort', 'retrieve_card', 'retrieve_deck', 'move', 'verify', 'return') NOT NULL,
    game_id VARCHAR(40) NOT NULL,
    sort_profile_id CHAR(36),
    priority SMALLINT UNSIGNED NOT NULL DEFAULT 100,
    status ENUM('ready', 'running', 'paused', 'completed', 'stopped', 'emergency_stopped', 'error') NOT NULL,
    requested_quantity INT UNSIGNED NOT NULL DEFAULT 0,
    processed_quantity INT UNSIGNED NOT NULL DEFAULT 0,
    request_payload JSON,
    error_summary JSON,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    started_at DATETIME(6),
    completed_at DATETIME(6),
    CONSTRAINT fk_job_game FOREIGN KEY (game_id) REFERENCES games(id),
    CONSTRAINT fk_job_sort_profile FOREIGN KEY (sort_profile_id) REFERENCES sort_profiles(id)
) ENGINE=InnoDB;

CREATE TABLE job_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_id CHAR(36) NOT NULL,
    sequence_number INT UNSIGNED NOT NULL,
    physical_card_id CHAR(36),
    catalog_card_id VARCHAR(80),
    source_location_id BIGINT UNSIGNED,
    destination_location_id BIGINT UNSIGNED,
    status ENUM('queued', 'identifying', 'matched', 'moving', 'placed', 'review', 'failed', 'cancelled') NOT NULL,
    recognition_candidates JSON,
    routing_reason VARCHAR(500),
    error_code VARCHAR(100),
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at DATETIME(6),
    UNIQUE KEY uq_job_sequence (job_id, sequence_number),
    CONSTRAINT fk_job_item_job FOREIGN KEY (job_id) REFERENCES jobs(id),
    CONSTRAINT fk_job_item_card FOREIGN KEY (physical_card_id) REFERENCES physical_cards(id),
    CONSTRAINT fk_job_item_catalog FOREIGN KEY (catalog_card_id) REFERENCES catalog_cards(id),
    CONSTRAINT fk_job_item_source FOREIGN KEY (source_location_id) REFERENCES storage_locations(id),
    CONSTRAINT fk_job_item_destination FOREIGN KEY (destination_location_id) REFERENCES storage_locations(id)
) ENGINE=InnoDB;

CREATE TABLE card_movements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    physical_card_id CHAR(36) NOT NULL,
    job_item_id BIGINT UNSIGNED,
    from_location_id BIGINT UNSIGNED,
    to_location_id BIGINT UNSIGNED,
    command_id CHAR(36) NOT NULL,
    command_status ENUM('requested', 'acknowledged', 'moving', 'sensor_confirmed', 'failed', 'reconciled') NOT NULL,
    sensor_evidence JSON,
    requested_at DATETIME(6) NOT NULL,
    confirmed_at DATETIME(6),
    CONSTRAINT fk_movement_card FOREIGN KEY (physical_card_id) REFERENCES physical_cards(id),
    CONSTRAINT fk_movement_job_item FOREIGN KEY (job_item_id) REFERENCES job_items(id),
    CONSTRAINT fk_movement_from FOREIGN KEY (from_location_id) REFERENCES storage_locations(id),
    CONSTRAINT fk_movement_to FOREIGN KEY (to_location_id) REFERENCES storage_locations(id)
) ENGINE=InnoDB;

CREATE TABLE calibration_positions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    location_id BIGINT UNSIGNED NOT NULL,
    controller_axis_set VARCHAR(80) NOT NULL DEFAULT 'gantry_xyz',
    x_mm DECIMAL(12,4) NOT NULL,
    y_mm DECIMAL(12,4) NOT NULL,
    z_mm DECIMAL(12,4) NOT NULL,
    approach_z_mm DECIMAL(12,4),
    motion_profile JSON,
    version INT UNSIGNED NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    calibrated_by VARCHAR(160),
    calibrated_at DATETIME(6) NOT NULL,
    UNIQUE KEY uq_calibration_version (location_id, version),
    CONSTRAINT fk_calibration_location FOREIGN KEY (location_id) REFERENCES storage_locations(id)
) ENGINE=InnoDB;

CREATE TABLE machine_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    job_id CHAR(36),
    severity ENUM('debug', 'info', 'warning', 'critical') NOT NULL,
    event_code VARCHAR(120) NOT NULL,
    message VARCHAR(1000) NOT NULL,
    event_data JSON,
    occurred_at DATETIME(6) NOT NULL,
    acknowledged_at DATETIME(6),
    acknowledged_by VARCHAR(160),
    KEY ix_machine_event_time (occurred_at),
    KEY ix_machine_event_job (job_id, occurred_at),
    CONSTRAINT fk_machine_event_job FOREIGN KEY (job_id) REFERENCES jobs(id)
) ENGINE=InnoDB;

