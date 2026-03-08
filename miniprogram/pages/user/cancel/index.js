const { request } = require('../../../utils/request');
const { ensureLogin } = require('../../../utils/auth');

Page({
  data: {
    confirmText: '',
    reason: '',
  },
  onShow() {
    ensureLogin();
  },
  inputField(event) {
    const { key } = event.currentTarget.dataset;
    this.setData({ [key]: event.detail.value });
  },
  submit() {
    request({
      url: '/user/cancel',
      method: 'POST',
      data: { confirmText: this.data.confirmText, reason: this.data.reason },
    }).then(() => {
      wx.removeStorageSync('token');
      getApp().globalData.token = '';
      wx.showToast({ title: '账号已注销', icon: 'success' });
      setTimeout(() => wx.switchTab({ url: '/pages/home/index' }), 300);
    });
  },
});
