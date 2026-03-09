Page({
  goMine() {
    wx.switchTab({ url: '/pages/mine/index' });
  },
  goTraining() {
    wx.navigateTo({ url: '/pages/training/full-set/index' });
  },
  goHelp() {
    wx.navigateTo({ url: '/pages/help/index' });
  },
  goContact() {
    wx.navigateTo({ url: '/pages/contact/index' });
  },
});
