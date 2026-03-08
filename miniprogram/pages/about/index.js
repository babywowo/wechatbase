const { request } = require('../../utils/request');

Page({
  data: {
    config: null,
  },
  onLoad() {
    request({ url: '/app/config' }).then((config) => this.setData({ config }));
  },
});
