const store = require('../store');
const { success } = require('../utils/response');

async function getFaqCategories(req, res) {
  const categories = await store.listFaqCategories();
  return success(res, { categories });
}

async function getFaqs(req, res, query) {
  const list = await store.listFaqs(query);
  return success(res, { list });
}

module.exports = {
  getFaqCategories,
  getFaqs,
};
