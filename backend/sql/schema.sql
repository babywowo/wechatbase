CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  open_id VARCHAR(128) NOT NULL UNIQUE,
  union_id VARCHAR(128) DEFAULT NULL,
  nickname VARCHAR(64) NOT NULL,
  avatar_url VARCHAR(512) NOT NULL DEFAULT '',
  mobile_bind_status TINYINT(1) NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL,
  last_login_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE,
  gender TINYINT NOT NULL DEFAULT 0,
  age_range VARCHAR(32) NOT NULL DEFAULT '',
  health_condition VARCHAR(255) NOT NULL DEFAULT '',
  practice_goal VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL UNIQUE,
  sound_enabled TINYINT(1) NOT NULL DEFAULT 1,
  voice_prompt_enabled TINYINT(1) NOT NULL DEFAULT 1,
  reminder_enabled TINYINT(1) NOT NULL DEFAULT 0,
  language VARCHAR(16) NOT NULL DEFAULT 'zh-CN',
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  token VARCHAR(128) NOT NULL UNIQUE,
  status VARCHAR(32) NOT NULL,
  expired_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS agreements (
  id VARCHAR(64) PRIMARY KEY,
  type VARCHAR(32) NOT NULL,
  version VARCHAR(32) NOT NULL,
  title VARCHAR(128) NOT NULL,
  content TEXT NOT NULL,
  effective_at DATETIME NOT NULL,
  must_accept TINYINT(1) NOT NULL DEFAULT 1,
  status VARCHAR(32) NOT NULL,
  UNIQUE KEY uniq_agreement_type_version (type, version)
);

CREATE TABLE IF NOT EXISTS agreement_accept_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  agreement_id VARCHAR(64) NOT NULL,
  agreement_type VARCHAR(32) NOT NULL,
  agreement_version VARCHAR(32) NOT NULL,
  accepted_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uniq_user_agreement (user_id, agreement_id)
);

CREATE TABLE IF NOT EXISTS permission_grant_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  permission_type VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  source_page VARCHAR(128) NOT NULL DEFAULT '',
  reported_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS faq_categories (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS faq_items (
  id VARCHAR(64) PRIMARY KEY,
  category_id VARCHAR(64) NOT NULL,
  question VARCHAR(255) NOT NULL,
  answer TEXT NOT NULL,
  sort INT NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS app_configs (
  id VARCHAR(32) PRIMARY KEY,
  app_name VARCHAR(128) NOT NULL,
  app_version VARCHAR(32) NOT NULL,
  about_text TEXT NOT NULL,
  contact_phone VARCHAR(64) NOT NULL,
  contact_email VARCHAR(128) NOT NULL,
  official_account VARCHAR(128) NOT NULL,
  service_time VARCHAR(128) NOT NULL,
  privacy_version VARCHAR(32) NOT NULL,
  user_agreement_version VARCHAR(32) NOT NULL,
  feature_flags_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS upload_files (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  biz_type VARCHAR(32) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_url VARCHAR(512) NOT NULL,
  file_size INT NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  created_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS account_deletion_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  reason VARCHAR(255) NOT NULL DEFAULT '',
  confirmed_at DATETIME NOT NULL,
  status VARCHAR(32) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS operation_logs (
  id VARCHAR(64) PRIMARY KEY,
  module_name VARCHAR(64) NOT NULL,
  action_name VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) DEFAULT NULL,
  result_code VARCHAR(32) NOT NULL,
  created_at DATETIME NOT NULL
);

INSERT INTO agreements (id, type, version, title, content, effective_at, must_accept, status)
VALUES
  ('agreement_privacy_1', 'privacy', '1.0.0', '隐私政策', '这里是隐私政策示例内容。', '2026-03-08 00:00:00', 1, 'published'),
  ('agreement_user_1', 'user', '1.0.0', '用户协议', '这里是用户协议示例内容。', '2026-03-08 00:00:00', 1, 'published')
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  content = VALUES(content),
  status = VALUES(status);

INSERT INTO faq_categories (id, name, sort, status)
VALUES
  ('faq_cat_1', '账号问题', 1, 'enabled'),
  ('faq_cat_2', '权限问题', 2, 'enabled')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  sort = VALUES(sort),
  status = VALUES(status);

INSERT INTO faq_items (id, category_id, question, answer, sort, status)
VALUES
  ('faq_1', 'faq_cat_1', '如何登录？', '在登录页勾选协议后点击微信一键登录即可。', 1, 'enabled'),
  ('faq_2', 'faq_cat_2', '为什么需要摄像头权限？', '后续拍摄与动作识别功能需要摄像头权限。', 1, 'enabled')
ON DUPLICATE KEY UPDATE
  question = VALUES(question),
  answer = VALUES(answer),
  sort = VALUES(sort),
  status = VALUES(status);

INSERT INTO app_configs (
  id,
  app_name,
  app_version,
  about_text,
  contact_phone,
  contact_email,
  official_account,
  service_time,
  privacy_version,
  user_agreement_version,
  feature_flags_json
)
VALUES (
  'default',
  'AI八段锦',
  '0.2.0',
  'AI八段锦智能教学小程序基础功能演示版。',
  '400-000-0000',
  'support@example.com',
  'AI八段锦服务号',
  '工作日 09:00-18:00',
  '1.0.0',
  '1.0.0',
  '{"feedbackEnabled":false,"internalMessageEnabled":false}'
)
ON DUPLICATE KEY UPDATE
  app_name = VALUES(app_name),
  app_version = VALUES(app_version),
  about_text = VALUES(about_text),
  contact_phone = VALUES(contact_phone),
  contact_email = VALUES(contact_email),
  official_account = VALUES(official_account),
  service_time = VALUES(service_time),
  privacy_version = VALUES(privacy_version),
  user_agreement_version = VALUES(user_agreement_version),
  feature_flags_json = VALUES(feature_flags_json);
