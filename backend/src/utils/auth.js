const crypto = require('crypto');

function createToken() {
  return crypto.randomBytes(24).toString('hex');
}

function createId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

module.exports = {
  createToken,
  createId,
};
