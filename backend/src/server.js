const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const config = require('./config');
const { wxLogin, logout } = require('./controllers/auth');
const { getCurrentUser, updateCurrentUser, cancelAccount } = require('./controllers/user');
const { getLatestAgreements, acceptAgreements } = require('./controllers/agreement');
const { getPermissionStatus, reportPermission } = require('./controllers/permission');
const { getSettings, updateSettings } = require('./controllers/setting');
const { getAppConfig, getContactInfo } = require('./controllers/config');
const { getFaqCategories, getFaqs } = require('./controllers/help');
const { uploadImage } = require('./controllers/upload');
const {
  getActiveTrainingProgram,
  getTrainingTemplate,
  createTrainingSession,
  completeTrainingSession,
  getTrainingSessionReport,
} = require('./controllers/training');
const store = require('./store');
const { fail, success } = require('./utils/response');

const port = config.port;

async function authenticate(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const session = await store.findActiveSessionByToken(token);
  if (!session) {
    return null;
  }

  const user = await store.getUserById(session.userId);
  if (!user || user.status !== 'active') {
    return null;
  }
  return user;
}

function serveUpload(req, res, pathname) {
  const uploadPath = path.resolve(__dirname, `../${pathname.replace(/^\//, '')}`);
  if (!fs.existsSync(uploadPath)) {
    return fail(res, 40401, '资源不存在', 404);
  }
  res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
  fs.createReadStream(uploadPath).pipe(res);
}

function withAuth(handler) {
  return async (req, res, query) => {
    const user = await authenticate(req);
    if (!user) {
      return fail(res, 40101, '未登录或登录已失效', 401);
    }

    req.currentUser = user;
    return handler(req, res, query);
  };
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      });
      return res.end();
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
    const pathname = parsedUrl.pathname;
    const query = Object.fromEntries(parsedUrl.searchParams.entries());

    if (pathname.startsWith('/uploads/')) {
      return serveUpload(req, res, pathname);
    }

    if (pathname === '/health') {
      return success(res, { status: 'ok' });
    }

    const trainingTemplateMatch = pathname.match(/^\/api\/v1\/training\/templates\/([^/]+)$/);
    if (req.method === 'GET' && trainingTemplateMatch) {
      return withAuth(getTrainingTemplate)(req, res, {
        templateId: decodeURIComponent(trainingTemplateMatch[1]),
      });
    }

    const trainingCompleteMatch = pathname.match(/^\/api\/v1\/training\/sessions\/([^/]+)\/complete$/);
    if (req.method === 'POST' && trainingCompleteMatch) {
      return withAuth(completeTrainingSession)(req, res, {
        sessionId: decodeURIComponent(trainingCompleteMatch[1]),
      });
    }

    const trainingReportMatch = pathname.match(/^\/api\/v1\/training\/sessions\/([^/]+)\/report$/);
    if (req.method === 'GET' && trainingReportMatch) {
      return withAuth(getTrainingSessionReport)(req, res, {
        sessionId: decodeURIComponent(trainingReportMatch[1]),
      });
    }

    const routes = {
      'POST /api/v1/auth/wx-login': wxLogin,
      'POST /api/v1/auth/logout': withAuth(logout),
      'GET /api/v1/user/me': withAuth(getCurrentUser),
      'PUT /api/v1/user/me': withAuth(updateCurrentUser),
      'POST /api/v1/user/cancel': withAuth(cancelAccount),
      'GET /api/v1/agreements/latest': getLatestAgreements,
      'POST /api/v1/agreements/accept': withAuth(acceptAgreements),
      'GET /api/v1/permissions/status': withAuth(getPermissionStatus),
      'POST /api/v1/permissions/report': withAuth(reportPermission),
      'GET /api/v1/settings/me': withAuth(getSettings),
      'PUT /api/v1/settings/me': withAuth(updateSettings),
      'GET /api/v1/app/config': getAppConfig,
      'GET /api/v1/help/faq-categories': getFaqCategories,
      'GET /api/v1/help/faqs': getFaqs,
      'GET /api/v1/help/contact': getContactInfo,
      'POST /api/v1/upload/image': withAuth(uploadImage),
      'GET /api/v1/training/programs/active': withAuth(getActiveTrainingProgram),
      'POST /api/v1/training/sessions': withAuth(createTrainingSession),
    };

    const route = routes[`${req.method} ${pathname}`];
    if (!route) {
      return fail(res, 40401, '资源不存在', 404);
    }

    return await route(req, res, query);
  } catch (error) {
    console.error(error);
    return fail(
      res,
      error.businessCode || 50001,
      error.publicMessage || '系统繁忙，请稍后重试',
      error.statusCode || 500,
    );
  }
});

if (require.main === module) {
  server.listen(port, () => {
    console.log(`Server running at http://127.0.0.1:${port}`);
  });
}

module.exports = {
  server,
};
