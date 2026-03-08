function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

function success(res, data = {}, message = 'ok') {
  sendJson(res, 200, {
    code: 0,
    message,
    data,
    requestId: Math.random().toString(36).slice(2, 10),
  });
}

function fail(res, code, message, statusCode = 400) {
  sendJson(res, statusCode, {
    code,
    message,
    requestId: Math.random().toString(36).slice(2, 10),
  });
}

module.exports = {
  success,
  fail,
  sendJson,
};
