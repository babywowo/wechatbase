const { createId } = require('../utils/auth');
const { createMemoryDb } = require('../data/defaults');

const db = createMemoryDb();

function nowIso() {
  return new Date().toISOString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

async function findUserByOpenId(openId) {
  return db.users.find((item) => item.openId === openId) || null;
}

async function getUserById(userId) {
  return db.users.find((item) => item.id === userId) || null;
}

async function getUserDetailById(userId) {
  const user = await getUserById(userId);
  if (!user) {
    return null;
  }

  const profile = db.profiles.find((item) => item.userId === userId) || {};
  return {
    userId: user.id,
    nickname: user.nickname,
    avatarUrl: user.avatarUrl,
    ageRange: profile.ageRange || '',
    healthCondition: profile.healthCondition || '',
    practiceGoal: profile.practiceGoal || '',
    mobileBindStatus: user.mobileBindStatus,
    status: user.status,
  };
}

async function createUser({ openId, unionId = '', nickname, avatarUrl }) {
  const timestamp = nowIso();
  const user = {
    id: createId('user'),
    openId,
    unionId,
    nickname: nickname || '微信用户',
    avatarUrl: avatarUrl || '',
    mobileBindStatus: false,
    status: 'active',
    lastLoginAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  db.users.push(user);
  db.profiles.push({
    id: createId('profile'),
    userId: user.id,
    gender: 0,
    ageRange: '',
    healthCondition: '',
    practiceGoal: '',
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  db.settings.push({
    id: createId('setting'),
    userId: user.id,
    soundEnabled: true,
    voicePromptEnabled: true,
    reminderEnabled: false,
    language: 'zh-CN',
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  return user;
}

async function updateLastLoginAt(userId) {
  const user = await getUserById(userId);
  if (!user) {
    return;
  }

  user.lastLoginAt = nowIso();
  user.updatedAt = nowIso();
}

async function createSession(userId, token, expiredAt) {
  db.sessions.push({
    id: createId('session'),
    userId,
    token,
    status: 'active',
    expiredAt,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
}

async function findActiveSessionByToken(token) {
  return db.sessions.find(
    (item) => item.token === token && item.status === 'active' && item.expiredAt > nowIso(),
  ) || null;
}

async function deactivateSessionByToken(token) {
  const session = db.sessions.find((item) => item.token === token && item.status === 'active');
  if (!session) {
    return;
  }

  session.status = 'inactive';
  session.updatedAt = nowIso();
}

async function deactivateSessionsByUserId(userId) {
  db.sessions
    .filter((item) => item.userId === userId && item.status === 'active')
    .forEach((item) => {
      item.status = 'inactive';
      item.updatedAt = nowIso();
    });
}

async function countAcceptedAgreements(userId) {
  return db.agreementAccepts.filter((item) => item.userId === userId).length;
}

async function listPublishedAgreements(types) {
  return db.agreements.filter((item) => item.status === 'published' && types.includes(item.type));
}

async function acceptAgreements(userId, records) {
  records.forEach((record) => {
    const target = db.agreements.find((item) => item.type === record.type && item.version === record.version);
    if (!target) {
      return;
    }

    const exists = db.agreementAccepts.find(
      (item) => item.userId === userId && item.agreementId === target.id,
    );
    if (!exists) {
      db.agreementAccepts.push({
        id: createId('accept'),
        userId,
        agreementId: target.id,
        agreementType: target.type,
        agreementVersion: target.version,
        acceptedAt: nowIso(),
        createdAt: nowIso(),
      });
    }
  });
}

async function updateUserProfile(userId, patch) {
  const user = await getUserById(userId);
  const profile = db.profiles.find((item) => item.userId === userId);
  if (!user || !profile) {
    return null;
  }

  if (typeof patch.nickname === 'string') user.nickname = patch.nickname;
  if (typeof patch.avatarUrl === 'string') user.avatarUrl = patch.avatarUrl;
  if (typeof patch.ageRange === 'string') profile.ageRange = patch.ageRange;
  if (typeof patch.healthCondition === 'string') profile.healthCondition = patch.healthCondition;
  if (typeof patch.practiceGoal === 'string') profile.practiceGoal = patch.practiceGoal;

  user.updatedAt = nowIso();
  profile.updatedAt = nowIso();
  return getUserDetailById(userId);
}

async function cancelAccount(userId, reason) {
  const user = await getUserById(userId);
  if (!user) {
    return null;
  }

  const timestamp = nowIso();
  user.status = 'cancelled';
  user.updatedAt = timestamp;

  db.deletionRecords.push({
    id: createId('delete'),
    userId,
    reason: reason || '',
    confirmedAt: timestamp,
    status: 'completed',
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  await deactivateSessionsByUserId(userId);
  return { success: true, cancelledAt: timestamp };
}

async function getPermissionStatus(userId) {
  const latest = { camera: 'unknown', microphone: 'unknown', album: 'unknown', location: 'unknown' };
  db.permissions
    .filter((item) => item.userId === userId)
    .forEach((item) => {
      latest[item.permissionType] = item.status;
    });
  return latest;
}

async function addPermissionRecord(userId, payload) {
  db.permissions.push({
    id: createId('permission'),
    userId,
    permissionType: payload.permissionType,
    status: payload.status,
    sourcePage: payload.sourcePage || '',
    reportedAt: nowIso(),
    createdAt: nowIso(),
  });
}

async function getSettings(userId) {
  return db.settings.find((item) => item.userId === userId) || null;
}

async function updateSettings(userId, patch) {
  const setting = await getSettings(userId);
  if (!setting) {
    return null;
  }

  ['soundEnabled', 'voicePromptEnabled', 'reminderEnabled', 'language'].forEach((key) => {
    if (patch[key] !== undefined) {
      setting[key] = patch[key];
    }
  });
  setting.updatedAt = nowIso();
  return setting;
}

async function getAppConfig() {
  return clone(db.appConfig);
}

async function getContactInfo() {
  return {
    phone: db.appConfig.contactPhone,
    email: db.appConfig.contactEmail,
    wechatOfficialAccount: db.appConfig.officialAccount,
    serviceTime: db.appConfig.serviceTime,
  };
}

async function getActiveTrainingProgram() {
  const program = db.trainingPrograms.find((item) => item.status === 'active') || null;
  return program ? clone(program) : null;
}

async function getTrainingTemplateById(templateId) {
  const template = db.trainingTemplates.find((item) => item.id === templateId && item.status === 'active') || null;
  return template ? clone(template) : null;
}

async function createTrainingSessionRecord(payload) {
  const timestamp = nowIso();
  const session = {
    id: createId('training_session'),
    userId: payload.userId,
    programId: payload.programId,
    templateId: payload.templateId,
    mode: payload.mode || 'full_set',
    difficulty: payload.difficulty || 'beginner',
    status: 'in_progress',
    summary: '',
    overallScore: 0,
    postureScore: 0,
    rhythmScore: 0,
    stabilityScore: 0,
    durationMs: 0,
    actionReports: [],
    feedback: [],
    nextFocus: '',
    startedAt: timestamp,
    completedAt: '',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  db.trainingSessions.push(session);
  return clone(session);
}

async function getTrainingSessionById(sessionId) {
  const session = db.trainingSessions.find((item) => item.id === sessionId) || null;
  return session ? clone(session) : null;
}

function buildTrainingReport(session) {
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
    actionReports: clone(session.actionReports),
    feedback: clone(session.feedback),
    nextFocus: session.nextFocus,
    startedAt: session.startedAt,
    completedAt: session.completedAt,
  };
}

async function completeTrainingSession(sessionId, userId, reportPayload) {
  const session = db.trainingSessions.find((item) => item.id === sessionId && item.userId === userId);
  if (!session) {
    return null;
  }

  const timestamp = nowIso();
  session.status = 'completed';
  session.summary = reportPayload.summary || '';
  session.overallScore = reportPayload.overallScore || 0;
  session.postureScore = reportPayload.postureScore || 0;
  session.rhythmScore = reportPayload.rhythmScore || 0;
  session.stabilityScore = reportPayload.stabilityScore || 0;
  session.durationMs = reportPayload.durationMs || 0;
  session.actionReports = clone(reportPayload.actionReports || []);
  session.feedback = clone(reportPayload.feedback || []);
  session.nextFocus = reportPayload.nextFocus || '';
  session.completedAt = timestamp;
  session.updatedAt = timestamp;

  return clone(session);
}

async function getTrainingSessionReport(sessionId, userId) {
  const session = db.trainingSessions.find((item) => item.id === sessionId && item.userId === userId) || null;
  return session ? buildTrainingReport(session) : null;
}

async function listFaqCategories() {
  return db.faqCategories
    .filter((item) => item.status === 'enabled')
    .sort((a, b) => a.sort - b.sort);
}

async function listFaqs(query) {
  return db.faqItems
    .filter((item) => item.status === 'enabled')
    .filter((item) => !query.categoryId || item.categoryId === query.categoryId)
    .filter((item) => !query.keyword || item.question.includes(query.keyword) || item.answer.includes(query.keyword))
    .sort((a, b) => a.sort - b.sort);
}

async function createUploadRecord(payload) {
  const record = {
    id: createId('file'),
    userId: payload.userId,
    bizType: payload.bizType || 'avatar',
    fileName: payload.fileName,
    fileUrl: payload.fileUrl,
    fileSize: payload.fileSize,
    mimeType: payload.mimeType,
    createdAt: nowIso(),
  };

  db.uploads.push(record);
  return record;
}

async function addOperationLog(moduleName, actionName, userId, resultCode = '0') {
  db.operationLogs.push({
    id: createId('log'),
    moduleName,
    actionName,
    userId,
    resultCode,
    createdAt: nowIso(),
  });
}

async function close() {}

module.exports = {
  driverName: 'memory',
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
