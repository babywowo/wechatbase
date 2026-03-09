const mysql = require('mysql2/promise');
const config = require('../config');
const { createId } = require('../utils/auth');

let pool;

function nowSql() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function normalizeBoolean(value) {
  return value === true || value === 1 || value === '1';
}

function parseJson(value, fallback = {}) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function mapTrainingProgram(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    status: row.status,
    intro: row.intro || '',
    templateId: row.templateId,
    templateVersion: row.templateVersion,
    estimatedDurationSec: Number(row.estimatedDurationSec || 0),
    actionCount: Number(row.actionCount || 0),
    difficulty: row.difficulty || 'beginner',
    guidance: parseJson(row.guidanceJson, []),
  };
}

function mapTrainingTemplate(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    programId: row.programId,
    name: row.name,
    version: row.version,
    status: row.status,
    tutorialVideoUrl: row.tutorialVideoUrl || '',
    samplingFps: Number(row.samplingFps || 0),
    runtimeFps: Number(row.runtimeFps || 0),
    scoreRefreshIntervalMs: Number(row.scoreRefreshIntervalMs || 0),
    scoringConfig: parseJson(row.scoringConfigJson, {}),
    difficultyProfiles: parseJson(row.difficultyProfilesJson, []),
    actions: parseJson(row.actionsJson, []),
  };
}

function mapTrainingSession(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    userId: row.userId,
    programId: row.programId,
    templateId: row.templateId,
    mode: row.mode,
    difficulty: row.difficulty,
    status: row.status,
    summary: row.summary || '',
    overallScore: Number(row.overallScore || 0),
    postureScore: Number(row.postureScore || 0),
    rhythmScore: Number(row.rhythmScore || 0),
    stabilityScore: Number(row.stabilityScore || 0),
    durationMs: Number(row.durationMs || 0),
    actionReports: parseJson(row.actionReportsJson, []),
    feedback: parseJson(row.feedbackJson, []),
    nextFocus: row.nextFocus || '',
    startedAt: row.startedAt,
    completedAt: row.completedAt || '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function buildTrainingReport(session) {
  if (!session) {
    return null;
  }

  return {
    sessionId: session.id,
    programId: session.programId,
    templateId: session.templateId,
    mode: session.mode,
    difficulty: session.difficulty,
    status: session.status,
    summary: session.summary,
    overallScore: session.overallScore,
    postureScore: session.postureScore,
    rhythmScore: session.rhythmScore,
    stabilityScore: session.stabilityScore,
    durationMs: session.durationMs,
    actionReports: session.actionReports,
    feedback: session.feedback,
    nextFocus: session.nextFocus,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
  };
}

async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      database: config.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
      dateStrings: true,
    });
  }

  return pool;
}

async function findUserByOpenId(openId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT id, open_id AS openId, union_id AS unionId, nickname, avatar_url AS avatarUrl, mobile_bind_status AS mobileBindStatus, status, last_login_at AS lastLoginAt, created_at AS createdAt, updated_at AS updatedAt FROM users WHERE open_id = ? LIMIT 1',
    [openId],
  );
  if (!rows[0]) {
    return null;
  }

  return { ...rows[0], mobileBindStatus: normalizeBoolean(rows[0].mobileBindStatus) };
}

async function getUserById(userId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT id, open_id AS openId, union_id AS unionId, nickname, avatar_url AS avatarUrl, mobile_bind_status AS mobileBindStatus, status, last_login_at AS lastLoginAt, created_at AS createdAt, updated_at AS updatedAt FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  if (!rows[0]) {
    return null;
  }

  return { ...rows[0], mobileBindStatus: normalizeBoolean(rows[0].mobileBindStatus) };
}

async function getUserDetailById(userId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    `SELECT
      u.id AS userId,
      u.nickname,
      u.avatar_url AS avatarUrl,
      u.mobile_bind_status AS mobileBindStatus,
      u.status,
      p.age_range AS ageRange,
      p.health_condition AS healthCondition,
      p.practice_goal AS practiceGoal
    FROM users u
    LEFT JOIN user_profiles p ON p.user_id = u.id
    WHERE u.id = ?
    LIMIT 1`,
    [userId],
  );
  if (!rows[0]) {
    return null;
  }

  return {
    ...rows[0],
    mobileBindStatus: normalizeBoolean(rows[0].mobileBindStatus),
    ageRange: rows[0].ageRange || '',
    healthCondition: rows[0].healthCondition || '',
    practiceGoal: rows[0].practiceGoal || '',
  };
}

async function createUser({ openId, unionId = '', nickname, avatarUrl }) {
  const conn = await getPool();
  const timestamp = nowSql();
  const userId = createId('user');

  await conn.query(
    'INSERT INTO users (id, open_id, union_id, nickname, avatar_url, mobile_bind_status, status, last_login_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, openId, unionId || null, nickname || '微信用户', avatarUrl || '', 0, 'active', timestamp, timestamp, timestamp],
  );
  await conn.query(
    'INSERT INTO user_profiles (id, user_id, gender, age_range, health_condition, practice_goal, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [createId('profile'), userId, 0, '', '', '', timestamp, timestamp],
  );
  await conn.query(
    'INSERT INTO user_settings (id, user_id, sound_enabled, voice_prompt_enabled, reminder_enabled, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [createId('setting'), userId, 1, 1, 0, 'zh-CN', timestamp, timestamp],
  );

  return getUserById(userId);
}

async function updateLastLoginAt(userId) {
  const conn = await getPool();
  const timestamp = nowSql();
  await conn.query('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?', [timestamp, timestamp, userId]);
}

async function createSession(userId, token, expiredAt) {
  const conn = await getPool();
  const timestamp = nowSql();
  await conn.query(
    'INSERT INTO user_sessions (id, user_id, token, status, expired_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [createId('session'), userId, token, 'active', expiredAt.slice(0, 19).replace('T', ' '), timestamp, timestamp],
  );
}

async function findActiveSessionByToken(token) {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT id, user_id AS userId, token, status, expired_at AS expiredAt, created_at AS createdAt, updated_at AS updatedAt FROM user_sessions WHERE token = ? AND status = ? AND expired_at > ? ORDER BY created_at DESC LIMIT 1',
    [token, 'active', nowSql()],
  );
  return rows[0] || null;
}

async function deactivateSessionByToken(token) {
  const conn = await getPool();
  await conn.query('UPDATE user_sessions SET status = ?, updated_at = ? WHERE token = ? AND status = ?', ['inactive', nowSql(), token, 'active']);
}

async function deactivateSessionsByUserId(userId) {
  const conn = await getPool();
  await conn.query('UPDATE user_sessions SET status = ?, updated_at = ? WHERE user_id = ? AND status = ?', ['inactive', nowSql(), userId, 'active']);
}

async function countAcceptedAgreements(userId) {
  const conn = await getPool();
  const [rows] = await conn.query('SELECT COUNT(*) AS total FROM agreement_accept_records WHERE user_id = ?', [userId]);
  return rows[0] ? Number(rows[0].total) : 0;
}

async function listPublishedAgreements(types) {
  const conn = await getPool();
  const placeholders = types.map(() => '?').join(', ');
  const [rows] = await conn.query(
    `SELECT id, type, version, title, content, effective_at AS effectiveAt, must_accept AS mustAccept, status FROM agreements WHERE status = 'published' AND type IN (${placeholders}) ORDER BY effective_at DESC`,
    types,
  );
  return rows.map((item) => ({ ...item, mustAccept: normalizeBoolean(item.mustAccept) }));
}

async function acceptAgreements(userId, records) {
  const conn = await getPool();
  for (const record of records) {
    const [rows] = await conn.query('SELECT id, type, version FROM agreements WHERE type = ? AND version = ? LIMIT 1', [record.type, record.version]);
    const target = rows[0];
    if (!target) {
      continue;
    }

    await conn.query(
      'INSERT INTO agreement_accept_records (id, user_id, agreement_id, agreement_type, agreement_version, accepted_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE accepted_at = VALUES(accepted_at)',
      [createId('accept'), userId, target.id, target.type, target.version, nowSql(), nowSql()],
    );
  }
}

async function updateUserProfile(userId, patch) {
  const conn = await getPool();
  const userFields = [];
  const userParams = [];
  const profileFields = [];
  const profileParams = [];

  if (typeof patch.nickname === 'string') {
    userFields.push('nickname = ?');
    userParams.push(patch.nickname);
  }
  if (typeof patch.avatarUrl === 'string') {
    userFields.push('avatar_url = ?');
    userParams.push(patch.avatarUrl);
  }
  if (typeof patch.ageRange === 'string') {
    profileFields.push('age_range = ?');
    profileParams.push(patch.ageRange);
  }
  if (typeof patch.healthCondition === 'string') {
    profileFields.push('health_condition = ?');
    profileParams.push(patch.healthCondition);
  }
  if (typeof patch.practiceGoal === 'string') {
    profileFields.push('practice_goal = ?');
    profileParams.push(patch.practiceGoal);
  }

  if (userFields.length) {
    userFields.push('updated_at = ?');
    userParams.push(nowSql(), userId);
    await conn.query(`UPDATE users SET ${userFields.join(', ')} WHERE id = ?`, userParams);
  }

  if (profileFields.length) {
    profileFields.push('updated_at = ?');
    profileParams.push(nowSql(), userId);
    await conn.query(`UPDATE user_profiles SET ${profileFields.join(', ')} WHERE user_id = ?`, profileParams);
  }

  return getUserDetailById(userId);
}

async function cancelAccount(userId, reason) {
  const conn = await getPool();
  const timestamp = nowSql();

  await conn.query('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', ['cancelled', timestamp, userId]);
  await conn.query(
    'INSERT INTO account_deletion_records (id, user_id, reason, confirmed_at, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [createId('delete'), userId, reason || '', timestamp, 'completed', timestamp, timestamp],
  );
  await deactivateSessionsByUserId(userId);

  return { success: true, cancelledAt: new Date().toISOString() };
}

async function getPermissionStatus(userId) {
  const conn = await getPool();
  const latest = { camera: 'unknown', microphone: 'unknown', album: 'unknown', location: 'unknown' };
  const [rows] = await conn.query(
    'SELECT permission_type AS permissionType, status FROM permission_grant_records WHERE user_id = ? ORDER BY reported_at ASC, created_at ASC',
    [userId],
  );

  rows.forEach((item) => {
    latest[item.permissionType] = item.status;
  });
  return latest;
}

async function addPermissionRecord(userId, payload) {
  const conn = await getPool();
  const timestamp = nowSql();
  await conn.query(
    'INSERT INTO permission_grant_records (id, user_id, permission_type, status, source_page, reported_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [createId('permission'), userId, payload.permissionType, payload.status, payload.sourcePage || '', timestamp, timestamp],
  );
}

async function getSettings(userId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT id, user_id AS userId, sound_enabled AS soundEnabled, voice_prompt_enabled AS voicePromptEnabled, reminder_enabled AS reminderEnabled, language, created_at AS createdAt, updated_at AS updatedAt FROM user_settings WHERE user_id = ? LIMIT 1',
    [userId],
  );
  if (!rows[0]) {
    return null;
  }

  return {
    ...rows[0],
    soundEnabled: normalizeBoolean(rows[0].soundEnabled),
    voicePromptEnabled: normalizeBoolean(rows[0].voicePromptEnabled),
    reminderEnabled: normalizeBoolean(rows[0].reminderEnabled),
  };
}

async function updateSettings(userId, patch) {
  const conn = await getPool();
  const fields = [];
  const params = [];

  if (patch.soundEnabled !== undefined) {
    fields.push('sound_enabled = ?');
    params.push(patch.soundEnabled ? 1 : 0);
  }
  if (patch.voicePromptEnabled !== undefined) {
    fields.push('voice_prompt_enabled = ?');
    params.push(patch.voicePromptEnabled ? 1 : 0);
  }
  if (patch.reminderEnabled !== undefined) {
    fields.push('reminder_enabled = ?');
    params.push(patch.reminderEnabled ? 1 : 0);
  }
  if (patch.language !== undefined) {
    fields.push('language = ?');
    params.push(patch.language);
  }

  if (fields.length) {
    fields.push('updated_at = ?');
    params.push(nowSql(), userId);
    await conn.query(`UPDATE user_settings SET ${fields.join(', ')} WHERE user_id = ?`, params);
  }

  return getSettings(userId);
}

async function getAppConfig() {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT app_name AS appName, app_version AS appVersion, about_text AS aboutText, contact_phone AS contactPhone, contact_email AS contactEmail, official_account AS officialAccount, service_time AS serviceTime, privacy_version AS privacyVersion, user_agreement_version AS userAgreementVersion, feature_flags_json AS featureFlagsJson FROM app_configs WHERE id = ? LIMIT 1',
    ['default'],
  );
  if (!rows[0]) {
    return null;
  }

  return {
    appName: rows[0].appName,
    appVersion: rows[0].appVersion,
    aboutText: rows[0].aboutText,
    contactPhone: rows[0].contactPhone,
    contactEmail: rows[0].contactEmail,
    officialAccount: rows[0].officialAccount,
    serviceTime: rows[0].serviceTime,
    privacyVersion: rows[0].privacyVersion,
    userAgreementVersion: rows[0].userAgreementVersion,
    featureFlags: parseJson(rows[0].featureFlagsJson, {}),
  };
}

async function getContactInfo() {
  const appConfig = await getAppConfig();
  if (!appConfig) {
    return null;
  }

  return {
    phone: appConfig.contactPhone,
    email: appConfig.contactEmail,
    wechatOfficialAccount: appConfig.officialAccount,
    serviceTime: appConfig.serviceTime,
  };
}

async function getActiveTrainingProgram() {
  const conn = await getPool();
  const [rows] = await conn.query(
    `SELECT
      id,
      code,
      name,
      status,
      intro,
      template_id AS templateId,
      template_version AS templateVersion,
      estimated_duration_sec AS estimatedDurationSec,
      action_count AS actionCount,
      difficulty,
      guidance_json AS guidanceJson
    FROM training_programs
    WHERE status = ?
    ORDER BY updated_at DESC
    LIMIT 1`,
    ['active'],
  );
  return mapTrainingProgram(rows[0]);
}

async function getTrainingTemplateById(templateId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    `SELECT
      id,
      program_id AS programId,
      name,
      version,
      status,
      tutorial_video_url AS tutorialVideoUrl,
      sampling_fps AS samplingFps,
      runtime_fps AS runtimeFps,
      score_refresh_interval_ms AS scoreRefreshIntervalMs,
      scoring_config_json AS scoringConfigJson,
      difficulty_profiles_json AS difficultyProfilesJson,
      actions_json AS actionsJson
    FROM training_templates
    WHERE id = ? AND status = ?
    LIMIT 1`,
    [templateId, 'active'],
  );
  return mapTrainingTemplate(rows[0]);
}

async function createTrainingSessionRecord(payload) {
  const conn = await getPool();
  const sessionId = createId('training_session');
  const timestamp = nowSql();

  await conn.query(
    `INSERT INTO training_sessions (
      id, user_id, program_id, template_id, mode, difficulty, status, summary,
      overall_score, posture_score, rhythm_score, stability_score, duration_ms,
      action_reports_json, feedback_json, next_focus, started_at, completed_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sessionId,
      payload.userId,
      payload.programId,
      payload.templateId,
      payload.mode || 'full_set',
      payload.difficulty || 'beginner',
      'in_progress',
      '',
      0,
      0,
      0,
      0,
      0,
      '[]',
      '[]',
      '',
      timestamp,
      null,
      timestamp,
      timestamp,
    ],
  );

  return getTrainingSessionById(sessionId);
}

async function getTrainingSessionById(sessionId) {
  const conn = await getPool();
  const [rows] = await conn.query(
    `SELECT
      id,
      user_id AS userId,
      program_id AS programId,
      template_id AS templateId,
      mode,
      difficulty,
      status,
      summary,
      overall_score AS overallScore,
      posture_score AS postureScore,
      rhythm_score AS rhythmScore,
      stability_score AS stabilityScore,
      duration_ms AS durationMs,
      action_reports_json AS actionReportsJson,
      feedback_json AS feedbackJson,
      next_focus AS nextFocus,
      started_at AS startedAt,
      completed_at AS completedAt,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM training_sessions
    WHERE id = ?
    LIMIT 1`,
    [sessionId],
  );
  return mapTrainingSession(rows[0]);
}

async function completeTrainingSession(sessionId, userId, reportPayload) {
  const conn = await getPool();
  const timestamp = nowSql();

  await conn.query(
    `UPDATE training_sessions SET
      status = ?,
      summary = ?,
      overall_score = ?,
      posture_score = ?,
      rhythm_score = ?,
      stability_score = ?,
      duration_ms = ?,
      action_reports_json = ?,
      feedback_json = ?,
      next_focus = ?,
      completed_at = ?,
      updated_at = ?
    WHERE id = ? AND user_id = ?`,
    [
      'completed',
      reportPayload.summary || '',
      reportPayload.overallScore || 0,
      reportPayload.postureScore || 0,
      reportPayload.rhythmScore || 0,
      reportPayload.stabilityScore || 0,
      reportPayload.durationMs || 0,
      JSON.stringify(reportPayload.actionReports || []),
      JSON.stringify(reportPayload.feedback || []),
      reportPayload.nextFocus || '',
      timestamp,
      timestamp,
      sessionId,
      userId,
    ],
  );

  return getTrainingSessionById(sessionId);
}

async function getTrainingSessionReport(sessionId, userId) {
  const session = await getTrainingSessionById(sessionId);
  if (!session || session.userId !== userId) {
    return null;
  }
  return buildTrainingReport(session);
}

async function listFaqCategories() {
  const conn = await getPool();
  const [rows] = await conn.query(
    'SELECT id, name, sort, status FROM faq_categories WHERE status = ? ORDER BY sort ASC',
    ['enabled'],
  );
  return rows;
}

async function listFaqs(query) {
  const conn = await getPool();
  const conditions = ['status = ?'];
  const params = ['enabled'];

  if (query.categoryId) {
    conditions.push('category_id = ?');
    params.push(query.categoryId);
  }
  if (query.keyword) {
    conditions.push('(question LIKE ? OR answer LIKE ?)');
    params.push(`%${query.keyword}%`, `%${query.keyword}%`);
  }

  const [rows] = await conn.query(
    `SELECT id, category_id AS categoryId, question, answer, sort, status FROM faq_items WHERE ${conditions.join(' AND ')} ORDER BY sort ASC`,
    params,
  );
  return rows;
}

async function createUploadRecord(payload) {
  const conn = await getPool();
  const record = {
    id: createId('file'),
    userId: payload.userId,
    bizType: payload.bizType || 'avatar',
    fileName: payload.fileName,
    fileUrl: payload.fileUrl,
    fileSize: payload.fileSize,
    mimeType: payload.mimeType,
    createdAt: new Date().toISOString(),
  };

  await conn.query(
    'INSERT INTO upload_files (id, user_id, biz_type, file_name, file_url, file_size, mime_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [record.id, record.userId, record.bizType, record.fileName, record.fileUrl, record.fileSize, record.mimeType, nowSql()],
  );
  return record;
}

async function addOperationLog(moduleName, actionName, userId, resultCode = '0') {
  const conn = await getPool();
  await conn.query(
    'INSERT INTO operation_logs (id, module_name, action_name, user_id, result_code, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [createId('log'), moduleName, actionName, userId || null, resultCode, nowSql()],
  );
}

async function close() {
  if (!pool) {
    return;
  }

  await pool.end();
  pool = null;
}

module.exports = {
  driverName: 'mysql',
  addOperationLog,
  addPermissionRecord,
  acceptAgreements,
  cancelAccount,
  close,
  completeTrainingSession,
  countAcceptedAgreements,
  createSession,
  createTrainingSessionRecord,
  createUploadRecord,
  createUser,
  deactivateSessionByToken,
  deactivateSessionsByUserId,
  findActiveSessionByToken,
  findUserByOpenId,
  getActiveTrainingProgram,
  getAppConfig,
  getContactInfo,
  getPermissionStatus,
  getSettings,
  getTrainingSessionById,
  getTrainingSessionReport,
  getTrainingTemplateById,
  getUserById,
  getUserDetailById,
  listFaqCategories,
  listFaqs,
  listPublishedAgreements,
  updateLastLoginAt,
  updateSettings,
  updateUserProfile,
};