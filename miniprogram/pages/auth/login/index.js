const { request } = require('../../../utils/request');

Page({
  data: {
    agreed: false,
    loading: false,
  },
  toggleAgree() {
    this.setData({ agreed: !this.data.agreed });
  },
  goAgreement(event) {
    const { type } = event.currentTarget.dataset;
    wx.navigateTo({ url: type === 'privacy' ? '/pages/agreement/privacy/index' : '/pages/agreement/user/index' });
  },
  login() {
    if (!this.data.agreed) {
      wx.showToast({ title: '请先阅读并同意相关协议', icon: 'none' });
      return;
    }
    this.setData({ loading: true });
    wx.login({
      success: ({ code }) => {
        request({
          url: '/auth/wx-login',
          method: 'POST',
          data: { code: code || `mock_${Date.now()}`, nickname: '微信用户' },
        }).then((data) => {
          const app = getApp();
          app.globalData.token = data.token;
          wx.setStorageSync('token', data.token);
          return request({
            url: '/agreements/accept',
            method: 'POST',
            data: {
              records: [
                { type: 'privacy', version: '1.0.0' },
                { type: 'user', version: '1.0.0' },
              ],
            },
          });
        }).then(() => {
          wx.showToast({ title: '登录成功', icon: 'success' });
          setTimeout(() => wx.navigateBack({ delta: 1 }), 300);
        }).catch(() => {
        }).finally(() => {
          this.setData({ loading: false });
        });
      },
      fail: () => {
        this.setData({ loading: false });
      },
    });
  },
});
