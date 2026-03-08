const { request } = require('../../utils/request');

Page({
  data: {
    categories: [],
    list: [],
  },
  onLoad() {
    request({ url: '/help/faq-categories' }).then((data) => {
      const category = data.categories[0];
      this.setData({ categories: data.categories });
      if (category) {
        this.loadFaqs(category.id);
      }
    });
  },
  loadFaqs(categoryId) {
    request({ url: `/help/faqs?categoryId=${categoryId}` }).then((data) => {
      this.setData({ list: data.list });
    });
  },
  chooseCategory(event) {
    this.loadFaqs(event.currentTarget.dataset.id);
  },
  goDetail(event) {
    const item = encodeURIComponent(JSON.stringify(event.currentTarget.dataset.item));
    wx.navigateTo({ url: `/pages/help/detail/index?item=${item}` });
  },
});
