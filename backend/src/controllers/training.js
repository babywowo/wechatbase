const store = require('../store');
const { readJson } = require('../utils/request');
const { success, fail } = require('../utils/response');

function normalizeScore(value, fallback = 0) {
  const score = Number(value);
  if (!Number.isFinite(score)) {
    return fallback;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

function normalizeDuration(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration < 0) {
    return 0;
  }
  return Math.round(duration);
}

function normalizeActionReports(actionReports) {
  if (!Array.isArray(actionReports)) {
    return [];
  }
  return actionReports.slice(0, 16).map((item, index) => ({
    actionId: typeof item.actionId === 'string' ? item.actionId : `action_${index + 1}`,
    actionName: typeof item.actionName === 'string' ? item.actionName : `动作 ${index + 1}`,
    score: normalizeScore(item.score, 0),
    feedback: typeof item.feedback === 'string' ? item.feedback : '',
  }));
}

function normalizeFeedback(feedback) {
  if (!Array.isArray(feedback)) {
    return [];
  }
  return feedback
    .filter((item) => typeof item === 'string' && item.trim())
    .slice(0, 5);
}

async function getActiveTrainingProgram(req, res) {
  const program = await store.getActiveTrainingProgram();
  if (!program) {
    return fail(res, 40401, '当前没有可用训练计划', 404);
  }
  return success(res, program);
}

async function getTrainingTemplate(req, res, query) {
  const template = await store.getTrainingTemplateById(query.templateId);
  if (!template) {
    return fail(res, 40401, '训练模板不存在', 404);
  }
  return success(res, template);
}

async function createTrainingSession(req, res) {
  const body = await readJson(req);
  if (!body.programId || !body.templateId) {
    return fail(res, 40001, '缺少 programId 或 templateId');
  }

  const program = await store.getActiveTrainingProgram();
  if (!program || program.id !== body.programId || program.templateId !== body.templateId) {
    return fail(res, 40001, '训练计划不存在或未启用');
  }

  const template = await store.getTrainingTemplateById(body.templateId);
  if (!template || template.programId !== program.id) {
    return fail(res, 40001, '训练模板不存在或与训练计划不匹配');
  }

  const session = await store.createTrainingSessionRecord({
    userId: req.currentUser.id,
    programId: program.id,
    templateId: template.id,
    mode: body.mode || 'full_set',
    difficulty: body.difficulty || program.difficulty || 'beginner',
  });

  await store.addOperationLog('training', 'create_session', req.currentUser.id);
  return success(res, {
    sessionId: session.id,
    programId: session.programId,
    templateId: session.templateId,
    mode: session.mode,
    difficulty: session.difficulty,
    status: session.status,
    startedAt: session.startedAt,
  });
}

async function completeTrainingSession(req, res, query) {
  const session = await store.getTrainingSessionById(query.sessionId);
  if (!session || session.userId !== req.currentUser.id) {
    return fail(res, 40401, '训练会话不存在', 404);
  }
  if (session.status === 'completed') {
    return fail(res, 40001, '训练会话已完成');
  }

  const body = await readJson(req);
  const overallScore = normalizeScore(body.overallScore, 0);
  const reportPayload = {
    summary: typeof body.summary === 'string' ? body.summary : '已完成整套训练骨架演示。',
    overallScore,
    postureScore: normalizeScore(body.postureScore, overallScore),
    rhythmScore: normalizeScore(body.rhythmScore, overallScore),
    stabilityScore: normalizeScore(body.stabilityScore, overallScore),
    durationMs: normalizeDuration(body.durationMs),
    actionReports: normalizeActionReports(body.actionReports),
    feedback: normalizeFeedback(body.feedback),
    nextFocus: typeof body.nextFocus === 'string' ? body.nextFocus : '',
  };

  const result = await store.completeTrainingSession(query.sessionId, req.currentUser.id, reportPayload);
  await store.addOperationLog('training', 'complete_session', req.currentUser.id);
  return success(res, {
    success: true,
    sessionId: result.id,
    status: result.status,
    overallScore: result.overallScore,
    completedAt: result.completedAt,
  });
}

async function getTrainingSessionReport(req, res, query) {
  const session = await store.getTrainingSessionById(query.sessionId);
  if (!session || session.userId !== req.currentUser.id) {
    return fail(res, 40401, '训练会话不存在', 404);
  }
  if (session.status !== 'completed') {
    return fail(res, 40001, '训练尚未完成，暂不可查看报告');
  }

  const report = await store.getTrainingSessionReport(query.sessionId, req.currentUser.id);
  return success(res, report);
}

module.exports = {
  getActiveTrainingProgram,
  getTrainingTemplate,
  createTrainingSession,
  completeTrainingSession,
  getTrainingSessionReport,
};