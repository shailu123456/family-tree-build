-- Sample family tree for the hackathon demonstration.
--
--            Grandfather
--            /         \
--         Father       Uncle
--         /    \          \
--       Son   Daughter    Cousin
--
-- Load after schema.sql:
--   mysql -u root -p < database/sample_data.sql
--
-- You can also load the same data from the website with the
-- "Load sample family" button (it uses the real REST API).

USE family_tree_db;

-- Parents must be inserted before their children because of the foreign key.
INSERT INTO family_members (member_id, name, parent_id) VALUES
    ('GF001', 'Grandfather', NULL),
    ('F001',  'Father',      'GF001'),
    ('U001',  'Uncle',       'GF001'),
    ('S001',  'Son',         'F001'),
    ('D001',  'Daughter',    'F001'),
    ('C001',  'Cousin',      'U001');
