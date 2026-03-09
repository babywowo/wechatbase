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

CREATE TABLE IF NOT EXISTS training_programs (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  status VARCHAR(32) NOT NULL,
  intro TEXT NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  template_version VARCHAR(32) NOT NULL,
  estimated_duration_sec INT NOT NULL DEFAULT 0,
  action_count INT NOT NULL DEFAULT 0,
  difficulty VARCHAR(32) NOT NULL DEFAULT 'beginner',
  guidance_json TEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS training_templates (
  id VARCHAR(64) PRIMARY KEY,
  program_id VARCHAR(64) NOT NULL,
  name VARCHAR(128) NOT NULL,
  version VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  tutorial_video_url VARCHAR(512) NOT NULL DEFAULT '',
  sampling_fps INT NOT NULL DEFAULT 15,
  runtime_fps INT NOT NULL DEFAULT 10,
  score_refresh_interval_ms INT NOT NULL DEFAULT 500,
  scoring_config_json TEXT NOT NULL,
  difficulty_profiles_json TEXT NOT NULL,
  actions_json LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY uniq_training_program_version (program_id, version)
);

CREATE TABLE IF NOT EXISTS training_sessions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  program_id VARCHAR(64) NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  mode VARCHAR(32) NOT NULL,
  difficulty VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  summary TEXT NOT NULL,
  overall_score INT NOT NULL DEFAULT 0,
  posture_score INT NOT NULL DEFAULT 0,
  rhythm_score INT NOT NULL DEFAULT 0,
  stability_score INT NOT NULL DEFAULT 0,
  duration_ms INT NOT NULL DEFAULT 0,
  action_reports_json LONGTEXT NOT NULL,
  feedback_json TEXT NOT NULL,
  next_focus VARCHAR(255) NOT NULL DEFAULT '',
  started_at DATETIME NOT NULL,
  completed_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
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

INSERT INTO training_programs (
  id,
  code,
  name,
  status,
  intro,
  template_id,
  template_version,
  estimated_duration_sec,
  action_count,
  difficulty,
  guidance_json,
  created_at,
  updated_at
)
VALUES (
  'training_program_full_set_v1',
  'baduanjin_full_set_v1',
  '八段锦整套训练',
  'active',
  '固定标准教程版，当前先打通模板、会话、报告链路。',
  'training_template_full_set_v1',
  '1.0.0',
  720,
  8,
  'beginner',
  '["手机横向固定","保持正面全身入镜","跟随标准节奏完整完成 8 式"]',
  '2026-03-08 00:00:00',
  '2026-03-08 00:00:00'
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  status = VALUES(status),
  intro = VALUES(intro),
  template_id = VALUES(template_id),
  template_version = VALUES(template_version),
  estimated_duration_sec = VALUES(estimated_duration_sec),
  action_count = VALUES(action_count),
  difficulty = VALUES(difficulty),
  guidance_json = VALUES(guidance_json),
  updated_at = VALUES(updated_at);

INSERT INTO training_templates (
  id,
  program_id,
  name,
  version,
  status,
  tutorial_video_url,
  sampling_fps,
  runtime_fps,
  score_refresh_interval_ms,
  scoring_config_json,
  difficulty_profiles_json,
  actions_json,
  created_at,
  updated_at
)
VALUES (
  'training_template_full_set_v1',
  'training_program_full_set_v1',
  '八段锦整套训练标准模板',
  '1.0.0',
  'active',
  '',
  15,
  10,
  500,
  '{"qualityGateMin":0.6,"timingToleranceMs":1200,"feedbackStrategy":"single_tip"}',
  '[{"level":"beginner","postureTolerance":0.72,"rhythmTolerance":0.7},{"level":"standard","postureTolerance":0.82,"rhythmTolerance":0.8}]',
  '[{"id":"baduanjin_action_1","name":"双手托天理三焦","expectedDurationSec":90,"keyJoints":["left_wrist","right_wrist","left_shoulder","right_shoulder"],"phases":[{"id":"prepare","name":"起势"},{"id":"lift","name":"上托"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_2","name":"左右开弓似射雕","expectedDurationSec":90,"keyJoints":["left_elbow","right_elbow","left_wrist","right_wrist"],"phases":[{"id":"prepare","name":"起势"},{"id":"open","name":"开弓"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_3","name":"调理脾胃须单举","expectedDurationSec":90,"keyJoints":["left_wrist","right_wrist","left_hip","right_hip"],"phases":[{"id":"prepare","name":"起势"},{"id":"raise","name":"上举"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_4","name":"五劳七伤往后瞧","expectedDurationSec":90,"keyJoints":["nose","left_shoulder","right_shoulder","left_hip","right_hip"],"phases":[{"id":"prepare","name":"起势"},{"id":"turn","name":"转体"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_5","name":"摇头摆尾去心火","expectedDurationSec":90,"keyJoints":["nose","left_hip","right_hip","left_knee","right_knee"],"phases":[{"id":"prepare","name":"起势"},{"id":"swing","name":"摆动"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_6","name":"两手攀足固肾腰","expectedDurationSec":90,"keyJoints":["left_wrist","right_wrist","left_hip","right_hip"],"phases":[{"id":"prepare","name":"起势"},{"id":"bend","name":"俯身"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_7","name":"攒拳怒目增气力","expectedDurationSec":90,"keyJoints":["left_wrist","right_wrist","left_elbow","right_elbow"],"phases":[{"id":"prepare","name":"起势"},{"id":"punch","name":"出拳"},{"id":"recover","name":"回收"}]},{"id":"baduanjin_action_8","name":"背后七颠百病消","expectedDurationSec":90,"keyJoints":["left_ankle","right_ankle","left_knee","right_knee"],"phases":[{"id":"prepare","name":"起势"},{"id":"rise","name":"提踵"},{"id":"recover","name":"回收"}]}]',
  '2026-03-08 00:00:00',
  '2026-03-08 00:00:00'
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  status = VALUES(status),
  tutorial_video_url = VALUES(tutorial_video_url),
  sampling_fps = VALUES(sampling_fps),
  runtime_fps = VALUES(runtime_fps),
  score_refresh_interval_ms = VALUES(score_refresh_interval_ms),
  scoring_config_json = VALUES(scoring_config_json),
  difficulty_profiles_json = VALUES(difficulty_profiles_json),
  actions_json = VALUES(actions_json),
  updated_at = VALUES(updated_at);
