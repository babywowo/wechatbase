const store = require('../store');
const { readJson } = require('../utils/request');
const { success, fail } = require('../utils/response');

async function getPermissionStatus(req, res) {
  const latest = await store.getPermissionStatus(req.currentUser.id);
  return success(res, latest);
}

async function reportPermission(req, res) {
  const body = await readJson(req);
  if (!body.permissionType || !body.status) {
    return fail(res, 40001, '参数错误：缺少权限信息');
  }

  await store.addPermissionRecord(req.currentUser.id, body);
  await store.addOperationLog('permission', 'report_permission', req.currentUser.id);
  return success(res, { success: true });
}

module.exports = {
  getPermissionStatus,
  reportPermission,
};
