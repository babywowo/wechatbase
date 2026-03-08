const store = require('../store');
const { readJson } = require('../utils/request');
const { success, fail } = require('../utils/response');

async function getSettings(req, res) {
  const setting = await store.getSettings(req.currentUser.id);
  return success(res, setting);
}

async function updateSettings(req, res) {
  const body = await readJson(req);
  if (body.language && !['zh-CN', 'zh-TW', 'en-US'].includes(body.language)) {
    return fail(res, 40001, '参数错误：language 非法');
  }

  await store.updateSettings(req.currentUser.id, body);
  await store.addOperationLog('setting', 'update_setting', req.currentUser.id);
  return success(res, { success: true });
}

module.exports = {
  getSettings,
  updateSettings,
};
