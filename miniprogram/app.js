const LOCAL_HOST = '127.0.0.1';
const LOCAL_PORT = '3100';

App({
  globalData: {
    // 真机调试时请改成电脑局域网 IP，例如 192.168.3.73
    baseUrl: `http://${LOCAL_HOST}:${LOCAL_PORT}/api/v1`,
    token: wx.getStorageSync('token') || '',
    userInfo: null,
    appConfig: null,
  },
  onLaunch() {
    this.globalData.token = wx.getStorageSync('token') || '';
  },
});
