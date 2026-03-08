const store = require('../store');
const { readJson } = require('../utils/request');
const { success, fail } = require('../utils/response');

async function getCurrentUser(req, res) {
  const detail = await store.getUserDetailById(req.currentUser.id);
  return success(res, detail);
}

async function updateCurrentUser(req, res) {
  const body = await readJson(req);
  if (typeof body.nickname === 'string') {
    if (body.nickname.length > 20) {
      return fail(res, 40001, '参数错误：nickname 长度超限');
    }
  }

  const userInfo = await store.updateUserProfile(req.currentUser.id, body);
  await store.addOperationLog('user', 'update_profile', req.currentUser.id);
  return success(res, {
    success: true,
    userInfo,
  });
}

async function cancelAccount(req, res) {
  const body = await readJson(req);
  if (body.confirmText !== '确认注销') {
    return fail(res, 40001, '请输入正确的确认内容');
  }

  const result = await store.cancelAccount(req.currentUser.id, body.reason || '');
  await store.addOperationLog('user', 'cancel_account', req.currentUser.id);
  return success(res, result);
}

module.exports = {
  getCurrentUser,
  updateCurrentUser,
  cancelAccount,
};
