const { request } = require('../../utils/request');

Page({
  data: {
    contact: null,
  },
  onLoad() {
    request({ url: '/help/contact' }).then((contact) => this.setData({ contact }));
  },
});
