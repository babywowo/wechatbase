function ensureLogin() {
  const token = wx.getStorageSync('token');
  if (!token) {
    wx.navigateTo({ url: '/pages/auth/login/index' });
    return false;
  }
  return true;
}

module.exports = {
  ensureLogin,
};
