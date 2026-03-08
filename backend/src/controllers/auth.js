const store = require('../store');
const { readJson, getToken } = require('../utils/request');
const { createToken } = require('../utils/auth');
const { success, fail } = require('../utils/response');
const { exchangeCodeForSession } = require('../services/wechat');

async function wxLogin(req, res) {
  const body = await readJson(req);
  if (!body.code) {
    return fail(res, 40001, '参数错误：缺少 code');
  }

  const sessionInfo = await exchangeCodeForSession(body.code);
  let user = await store.findUserByOpenId(sessionInfo.openId);
  const isNewUser = !user;

  if (!user) {
    user = await store.createUser({
      openId: sessionInfo.openId,
      unionId: sessionInfo.unionId,
      nickname: body.nickname,
      avatarUrl: body.avatarUrl,
    });
  } else {
    if (user.status !== 'active') {
      return fail(res, 40301, '账号不可用', 403);
    }
    await store.updateLastLoginAt(user.id);
  }

  const token = createToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  await store.createSession(user.id, token, expiresAt);

  await store.addOperationLog('auth', 'login', user.id);
  const acceptedCount = await store.countAcceptedAgreements(user.id);

  return success(res, {
    token,
    expiresAt,
    isNewUser,
    agreementPending: acceptedCount < 2,
    userInfo: {
      userId: user.id,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      status: user.status,
    },
  });
}

async function logout(req, res) {
  const token = getToken(req);
  const session = await store.findActiveSessionByToken(token);
  if (session) {
    await store.deactivateSessionByToken(token);
    await store.addOperationLog('auth', 'logout', session.userId);
  }

  return success(res, { success: true });
}

module.exports = {
  wxLogin,
  logout,
};
