const LOCAL_HOST = '192.168.3.73';
const LOCAL_PORT = '3000';

App({
  globalData: {
    // 真机调试时请改成电脑局域网 IP，例如 192.168.3.73
    baseUrl: `http://${LOCAL_HOST}:${LOCAL_PORT}/api/v1`,
    token: wx.getStorageSync('token') || '',
    userInfo: null,
    appConfig: null,
    // 接入真实 MediaPipe / 姿态 SDK 时，可在此挂载处理器：
    // mediaPipePoseProcessor.processFrame(frame)
    // 或 poseProcessor.detectPose(frame)
    mediaPipePoseProcessor: null,
    poseProcessor: null,
    poseRuntimeConfig: {
      autoInitRealPoseProcessor: true,
      blazePose: {
        modelType: 'lite',
        enableSmoothing: true,
        useMirrorModelHost: true,
        detectorModelUrl: '',
        landmarkModelUrl: '',
      },
    },
    tfjsPluginConfigured: false,
    tfjsPluginBackendName: '',
  },
  onLaunch() {
    this.globalData.token = wx.getStorageSync('token') || '';
  },
});
