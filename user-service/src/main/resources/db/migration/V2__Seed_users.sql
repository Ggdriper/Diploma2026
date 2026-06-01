-- Seed test users (password: "password" for all)
-- BCrypt hash of "password" (NOT password123)
INSERT INTO auth.users (id, email, password_hash, first_name, last_name, role, is_active)
VALUES
  ('d36f6436-f295-423b-bdea-a7d2f2f77257',
   'admin@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'System', 'Admin', 'ADMIN', TRUE),
  ('6e72bee5-ff64-4c57-b14c-44b799a8c819',
   'user@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'Ivan', 'Petrov', 'USER', TRUE),
  ('e2b5246f-8fd0-469a-8647-72df42acbf37',
   'courier@delivery.com',
   '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
   'Alexey', 'Sidorov', 'COURIER', TRUE)
ON CONFLICT (email) DO UPDATE
  SET password_hash = EXCLUDED.password_hash,
      first_name    = EXCLUDED.first_name,
      last_name     = EXCLUDED.last_name;
