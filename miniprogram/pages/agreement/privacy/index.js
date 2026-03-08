const { request } = require('../../../utils/request');

Page({
  data: { agreement: null },
  onLoad() {
    request({ url: '/agreements/latest?types=privacy' }).then((data) => {
      this.setData({ agreement: data.agreements[0] || null });
    });
  },
});
