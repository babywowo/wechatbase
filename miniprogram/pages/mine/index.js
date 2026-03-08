const { request } = require('../../utils/request');

Page({
  data: {
    userInfo: null,
  },
  onShow() {
    const token = wx.getStorageSync('token');
    if (!token) {
      this.setData({ userInfo: null });
      return;
    }
    request({ url: '/user/me' }).then((userInfo) => {
      this.setData({ userInfo });
      getApp().globalData.userInfo = userInfo;
    }).catch(() => {});
  },
  goLogin() {
    wx.navigateTo({ url: '/pages/auth/login/index' });
  },
  goPage(event) {
    const { url } = event.currentTarget.dataset;
    wx.navigateTo({ url });
  },
});
