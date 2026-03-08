Page({
  goMine() {
    wx.switchTab({ url: '/pages/mine/index' });
  },
  goHelp() {
    wx.navigateTo({ url: '/pages/help/index' });
  },
  goContact() {
    wx.navigateTo({ url: '/pages/contact/index' });
  },
});
