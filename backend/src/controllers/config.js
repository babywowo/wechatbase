const store = require('../store');
const { success } = require('../utils/response');

async function getAppConfig(req, res) {
  const appConfig = await store.getAppConfig();
  return success(res, appConfig);
}

async function getContactInfo(req, res) {
  const contactInfo = await store.getContactInfo();
  return success(res, contactInfo);
}

module.exports = {
  getAppConfig,
  getContactInfo,
};
