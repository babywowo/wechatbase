const store = require('../store');
const { readJson } = require('../utils/request');
const { success, fail } = require('../utils/response');

async function getLatestAgreements(req, res, query) {
  const types = (query.types || 'privacy,user').split(',');
  const agreements = await store.listPublishedAgreements(types);
  return success(res, { agreements });
}

async function acceptAgreements(req, res) {
  const body = await readJson(req);
  if (!Array.isArray(body.records) || !body.records.length) {
    return fail(res, 40001, '参数错误：缺少协议记录');
  }

  await store.acceptAgreements(req.currentUser.id, body.records);
  await store.addOperationLog('agreement', 'accept_agreement', req.currentUser.id);
  return success(res, { success: true });
}

module.exports = {
  getLatestAgreements,
  acceptAgreements,
};
