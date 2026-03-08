function request(options) {
  const app = getApp();
  const url = `${app.globalData.baseUrl}${options.url}`;
  return new Promise((resolve, reject) => {
    wx.request({
      url,
      method: options.method || 'GET',
      data: options.data || {},
      header: {
        'Content-Type': 'application/json',
        Authorization: app.globalData.token ? `Bearer ${app.globalData.token}` : '',
      },
      success(res) {
        const { data } = res;
        if (data.code === 0) {
          resolve(data.data);
          return;
        }
        if (data.code === 40101) {
          wx.removeStorageSync('token');
          app.globalData.token = '';
          wx.showToast({ title: '登录已失效', icon: 'none' });
          reject(data);
          return;
        }
        wx.showToast({ title: data.message || '请求失败', icon: 'none' });
        reject(data);
      },
      fail(error) {
        console.error('request failed', { url, error });
        wx.showToast({ title: '网络异常，请检查地址和后端', icon: 'none' });
        reject(error);
      },
    });
  });
}

module.exports = {
  request,
};
