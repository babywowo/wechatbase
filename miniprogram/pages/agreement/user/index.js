const { request } = require('../../../utils/request');

Page({
  data: { agreement: null },
  onLoad() {
    request({ url: '/agreements/latest?types=user' }).then((data) => {
      this.setData({ agreement: data.agreements[0] || null });
    });
  },
});
