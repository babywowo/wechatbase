const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');

Page({
  data: {
    soundEnabled: true,
    voicePromptEnabled: true,
  },
  onShow() {
    if (!ensureLogin()) return;
    request({ url: '/settings/me' }).then((data) => this.setData(data));
  },
  onSwitchChange(event) {
    const key = event.currentTarget.dataset.key;
    const value = event.detail.value;
    this.setData({ [key]: value });
    request({ url: '/settings/me', method: 'PUT', data: { [key]: value } }).then(() => {
      wx.showToast({ title: '设置已更新', icon: 'success' });
    });
  },
  clearCache() {
    wx.clearStorageSync();
    wx.showToast({ title: '缓存已清理', icon: 'success' });
  },
  goPage(event) {
    wx.navigateTo({ url: event.currentTarget.dataset.url });
  },
});
