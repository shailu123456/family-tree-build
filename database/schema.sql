-- Smart Family Relationship Explorer Using Tree Data Structures
-- MySQL schema
--
-- Run this file once with:
--   mysql -u root -p < database/schema.sql
--
-- The Spring Boot backend can also create this table automatically
-- because spring.jpa.hibernate.ddl-auto=update by default.

CREATE DATABASE IF NOT EXISTS family_tree_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE family_tree_db;

CREATE TABLE IF NOT EXISTS family_members (
    member_id VARCHAR(50) NOT NULL,
    name      VARCHAR(100) NOT NULL,
    parent_id VARCHAR(50) NULL,
    PRIMARY KEY (member_id),
    CONSTRAINT fk_family_members_parent
        FOREIGN KEY (parent_id)
        REFERENCES family_members (member_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
