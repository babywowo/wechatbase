const config = require('../config');

function createPublicError(publicMessage, businessCode = 50001, statusCode = 500) {
  const error = new Error(publicMessage);
  error.publicMessage = publicMessage;
  error.businessCode = businessCode;
  error.statusCode = statusCode;
  return error;
}

function buildMockSession(code) {
  return {
    openId: `mock_openid_${code}`,
    unionId: '',
    sessionKey: '',
    provider: 'mock',
  };
}

async function exchangeCodeForSession(code) {
  if (!code) {
    throw createPublicError('参数错误：缺少 code', 40001, 400);
  }

  const { mode, appId, secret } = config.wechat;
  const hasCredential = Boolean(appId && secret);

  if (mode === 'mock' || (mode === 'auto' && !hasCredential)) {
    return buildMockSession(code);
  }

  if (!hasCredential) {
    throw createPublicError('微信登录配置缺失，请检查 WECHAT_APPID 和 WECHAT_SECRET', 50001, 500);
  }

  const query = new URLSearchParams({
    appid: appId,
    secret,
    js_code: code,
    grant_type: 'authorization_code',
  });

  try {
    const response = await fetch(`https://api.weixin.qq.com/sns/jscode2session?${query.toString()}`, {
      signal: AbortSignal.timeout(8000),
    });
    const payload = await response.json();

    if (!response.ok || payload.errcode || !payload.openid) {
      throw createPublicError(
        `微信登录失败：${payload.errmsg || 'code2session 调用失败'}`,
        50001,
        502,
      );
    }

    return {
      openId: payload.openid,
      unionId: payload.unionid || '',
      sessionKey: payload.session_key || '',
      provider: 'wechat',
    };
  } catch (error) {
    if (error.publicMessage) {
      throw error;
    }
    throw createPublicError('微信登录失败，请稍后重试', 50001, 502);
  }
}

module.exports = {
  exchangeCodeForSession,
};