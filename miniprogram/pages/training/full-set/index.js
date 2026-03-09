const { request } = require('../../../utils/request');
const { ensureLogin } = require('../../../utils/auth');
const { createTrainingEngine } = require('../../../utils/training-engine');
const { createPoseInputAdapter } = require('../../../utils/pose-input-adapter');
const { clearPoseProcessor, registerPoseProcessor, resolvePoseProcessor } = require('../../../utils/pose-processor-registry');
const { createDemoPoseProcessor } = require('../../../utils/demo-pose-processor');
const { createWechatBlazePoseProcessor } = require('../../../utils/wechat-blazepose-processor');

function getErrorMessage(error, fallback) {
  if (error && typeof error.message === 'string' && error.message) {
    return error.message;
  }
  return fallback;
}

function createEmptyRuntimeState() {
  return {
    status: 'idle',
    currentActionName: '未开始',
    currentPhaseName: '待机',
    elapsedSec: 0,
    frameCount: 0,
    overallScore: 0,
    postureScore: 0,
    rhythmScore: 0,
    stabilityScore: 0,
    qualityScore: 0,
    qualityText: '未开始',
    progressPercent: 0,
    currentTip: '训练尚未开始。',
    completedActionCount: 0,
    totalActionCount: 0,
    difficulty: 'beginner',
    inputMode: 'simulation',
    inputSource: 'mock_pose_source',
    inputStatus: 'idle',
    inputMessage: '当前未启动相机输入。',
    inputFrameCount: 0,
    poseFrameCount: 0,
    landmarkCount: 0,
    cameraAuthorized: false,
    cameraActive: false,
    poseDetected: false,
    processorName: '',
    processorSource: '',
    processorKind: '',
    phaseConfidence: 0,
    phaseCandidateName: '',
    phaseDriveMode: 'time_fallback',
    scoreDriver: 'simulation',
    actionQualitySummary: '训练尚未开始。',
  };
}

function getCameraPermissionStatus() {
  return new Promise((resolve) => {
    if (typeof wx === 'undefined' || typeof wx.getSetting !== 'function') {
      resolve(false);
      return;
    }

    wx.getSetting({
      success(res) {
        resolve(!!(res.authSetting && res.authSetting['scope.camera']));
      },
      fail() {
        resolve(false);
      },
    });
  });
}

Page({
  data: {
    hasLogin: false,
    loading: false,
    submitting: false,
    runtimeSubmitting: false,
    program: null,
    template: null,
    session: null,
    report: null,
    errorMessage: '',
    runtimeState: createEmptyRuntimeState(),
    runtimeReady: false,
    runtimeRunning: false,
    runtimePaused: false,
    cameraAuthorized: false,
    registeredProcessorName: '',
    registeredProcessorSource: '',
    registeredProcessorKind: '',
    realPoseInitializing: false,
    realPoseReady: false,
    realPoseModelType: 'lite',
    realPoseStatusMessage: '尚未初始化真实姿态处理器。',
    diagPipeline: {
      cameraOk: false,
      processorOk: false,
      processorWarn: false,
      landmarkOk: false,
      scoringLive: false,
    },
  },
  onLoad() {
    this.runtime = null;
    this.poseInputAdapter = null;
    this.realPoseProcessor = null;
    this.realPoseInitPromise = null;
    this.autoSubmitting = false;

    const app = getApp();
    const modelType = app && app.globalData && app.globalData.poseRuntimeConfig && app.globalData.poseRuntimeConfig.blazePose
      ? app.globalData.poseRuntimeConfig.blazePose.modelType || 'lite'
      : 'lite';

    this.setData({
      realPoseModelType: modelType,
    });

    if (app && app.globalData && app.globalData.poseRuntimeConfig && app.globalData.poseRuntimeConfig.autoInitRealPoseProcessor !== false) {
      this.initRealPoseProcessor({ silent: true });
    }
  },
  onShow() {
    const hasLogin = !!wx.getStorageSync('token');
    getApp().globalData.token = wx.getStorageSync('token') || '';
    this.setData({ hasLogin });
    this.refreshCameraPermissionStatus();
    this.refreshProcessorRegistrationState();
    if (!hasLogin) {
      this.disposeRuntime();
      this.setData({
        loading: false,
        submitting: false,
        runtimeSubmitting: false,
        program: null,
        template: null,
        session: null,
        report: null,
        errorMessage: '请先登录后再开始整套训练。',
        runtimeState: createEmptyRuntimeState(),
        runtimeReady: false,
        runtimeRunning: false,
        runtimePaused: false,
      });
      return;
    }
    this.loadTrainingMeta();
  },
  onUnload() {
    this.disposeRuntime();
    this.teardownRealPoseProcessor();
  },
  refreshCameraPermissionStatus() {
    getCameraPermissionStatus().then((cameraAuthorized) => {
      this.setData({ cameraAuthorized });
    });
  },
  refreshProcessorRegistrationState() {
    const resolved = resolvePoseProcessor();
    this.setData({
      registeredProcessorName: resolved.processor ? (resolved.processor.name || resolved.processor.id || 'external_pose_processor') : '',
      registeredProcessorSource: resolved.source || '',
      registeredProcessorKind: resolved.kind || '',
    });
  },
  goBack() {
    if (getCurrentPages().length > 1) {
      wx.navigateBack();
    } else {
      wx.switchTab({ url: '/pages/home/index' });
    }
  },
  goLogin() {
    wx.navigateTo({ url: '/pages/auth/login/index' });
  },
  enableDemoPoseProcessor() {
    registerPoseProcessor(createDemoPoseProcessor());
    this.refreshProcessorRegistrationState();
    this.setData({
      realPoseStatusMessage: '当前已切换为示例处理器，可继续手动启用真实 BlazePose 处理器。',
    });
    wx.showToast({ title: '已启用示例处理器', icon: 'success' });
  },
  enableRealPoseProcessor() {
    this.initRealPoseProcessor({ showSuccessToast: true });
  },
  clearRegisteredPoseProcessor() {
    clearPoseProcessor();
    this.refreshProcessorRegistrationState();
    this.setData({
      realPoseStatusMessage: this.realPoseProcessor
        ? '已清除当前注册处理器，真实 BlazePose 处理器仍可重新启用。'
        : '已清除当前处理器。',
    });
    wx.showToast({ title: '已清除处理器', icon: 'success' });
  },
  openCameraSetting() {
    if (typeof wx.openSetting !== 'function') {
      wx.showToast({ title: '当前环境不支持打开设置', icon: 'none' });
      return;
    }
    wx.openSetting({
      success: () => {
        this.refreshCameraPermissionStatus();
      },
    });
  },
  refreshMeta() {
    if (!ensureLogin()) return;
    this.loadTrainingMeta();
  },
  resetRuntimeState(totalActionCount, difficulty) {
    const runtimeState = createEmptyRuntimeState();
    runtimeState.totalActionCount = totalActionCount || 0;
    runtimeState.difficulty = difficulty || runtimeState.difficulty;
    this.setData({
      runtimeState,
      runtimeReady: false,
      runtimeRunning: false,
      runtimePaused: false,
    });
  },
  applyRuntimeState(snapshot) {
    const cameraOk = !!snapshot.cameraActive;
    const processorOk = !!snapshot.processorName && snapshot.processorKind === 'external';
    const processorWarn = !!snapshot.processorName && snapshot.processorKind !== 'external';
    const landmarkOk = (snapshot.landmarkCount || 0) >= 15;
    const scoringLive = snapshot.scoreDriver === 'landmarks';
    this.setData({
      runtimeState: snapshot,
      runtimeReady: snapshot.status !== 'idle',
      runtimeRunning: snapshot.status === 'running',
      runtimePaused: snapshot.status === 'paused',
      diagPipeline: { cameraOk, processorOk, processorWarn, landmarkOk, scoringLive },
    });
  },
  disposeRuntime() {
    if (this.runtime) {
      this.runtime.dispose();
      this.runtime = null;
    }
    this.poseInputAdapter = null;
  },
  getRealPoseProcessor() {
    if (this.realPoseProcessor) {
      return this.realPoseProcessor;
    }

    const app = getApp();
    const blazePoseConfig = app && app.globalData && app.globalData.poseRuntimeConfig
      ? (app.globalData.poseRuntimeConfig.blazePose || {})
      : {};

    this.realPoseProcessor = createWechatBlazePoseProcessor({
      modelType: blazePoseConfig.modelType || 'lite',
      enableSmoothing: blazePoseConfig.enableSmoothing !== false,
      useMirrorModelHost: blazePoseConfig.useMirrorModelHost !== false,
      detectorModelUrl: blazePoseConfig.detectorModelUrl || '',
      landmarkModelUrl: blazePoseConfig.landmarkModelUrl || '',
    });

    return this.realPoseProcessor;
  },
  initRealPoseProcessor(options) {
    const initOptions = options || {};
    if (this.realPoseInitPromise) {
      return this.realPoseInitPromise;
    }

    const processor = this.getRealPoseProcessor();
    this.setData({
      realPoseInitializing: true,
      realPoseStatusMessage: '正在初始化真实 BlazePose 处理器...',
    });

    this.realPoseInitPromise = processor.ensureReady()
      .then(() => {
        registerPoseProcessor(processor);
        this.refreshProcessorRegistrationState();
        this.setData({
          realPoseInitializing: false,
          realPoseReady: true,
          realPoseStatusMessage: '真实 BlazePose 处理器已就绪，训练可优先使用 33 点 landmarks。',
        });

        if (this.runtime) {
          this.applyRuntimeState(this.runtime.getState());
        }

        if (initOptions.showSuccessToast) {
          wx.showToast({ title: '真实处理器已启用', icon: 'success' });
        }
        return processor;
      })
      .catch((error) => {
        console.error('real pose processor init failed', error);
        const message = getErrorMessage(error, '真实姿态处理器初始化失败，请检查 tfjsPlugin 配置与模型访问。');
        this.setData({
          realPoseInitializing: false,
          realPoseReady: false,
          realPoseStatusMessage: message,
        });
        if (!initOptions.silent) {
          wx.showToast({ title: '真实处理器初始化失败', icon: 'none' });
        }
        return null;
      })
      .finally(() => {
        this.realPoseInitPromise = null;
      });

    return this.realPoseInitPromise;
  },
  teardownRealPoseProcessor() {
    if (!this.realPoseProcessor) {
      return;
    }

    const resolved = resolvePoseProcessor();
    if (resolved.processor === this.realPoseProcessor) {
      clearPoseProcessor();
    }

    if (typeof this.realPoseProcessor.dispose === 'function') {
      this.realPoseProcessor.dispose();
    }

    this.realPoseProcessor = null;
    this.realPoseInitPromise = null;
  },
  createRuntime() {
    const { template, program } = this.data;
    this.disposeRuntime();
    this.poseInputAdapter = createPoseInputAdapter({
      runtimeFps: template.runtimeFps,
    });
    this.runtime = createTrainingEngine({
      template,
      difficulty: (program && program.difficulty) || 'beginner',
      inputAdapter: this.poseInputAdapter,
      onTick: (snapshot) => {
        this.applyRuntimeState(snapshot);
      },
      onFinish: (report) => {
        this.submitTrainingResult(report, true);
      },
    });
    this.applyRuntimeState(this.runtime.getState());
  },
  loadTrainingMeta() {
    console.log('[TrainingPage] loadTrainingMeta called, token exists:', !!getApp().globalData.token);
    this.setData({ loading: true, errorMessage: '' });
    request({ url: '/training/programs/active' })
      .then((program) => {
        console.log('[TrainingPage] program loaded:', program && program.id, 'templateId:', program && program.templateId);
        this.setData({ program, template: null, report: null });
        return request({ url: `/training/templates/${program.templateId}` });
      })
      .then((template) => {
        console.log('[TrainingPage] template loaded:', template && template.id, 'actions:', template && template.actions && template.actions.length);
        this.setData({ template });
        this.resetRuntimeState(template.actions.length, (this.data.program && this.data.program.difficulty) || 'beginner');
      })
      .catch((error) => {
        console.error('[TrainingPage] loadTrainingMeta error:', error);
        this.setData({
          errorMessage: getErrorMessage(error, '训练计划加载失败，请稍后重试。'),
        });
      })
      .finally(() => {
        console.log('[TrainingPage] loadTrainingMeta finished, program:', !!this.data.program, 'template:', !!this.data.template);
        this.setData({ loading: false });
      });
  },
  startTraining() {
    console.log('[TrainingPage] startTraining called, program:', !!this.data.program, 'template:', !!this.data.template, 'runtimeRunning:', this.data.runtimeRunning);
    if (!ensureLogin()) return;
    if (this.data.runtimeRunning) {
      wx.showToast({ title: '训练进行中', icon: 'none' });
      return;
    }
    if (!this.data.program || !this.data.template) {
      console.warn('[TrainingPage] startTraining blocked: program or template missing');
      wx.showToast({ title: '训练模板尚未加载完成', icon: 'none' });
      return;
    }
    if (!this.data.realPoseReady && !this.data.realPoseInitializing) {
      this.initRealPoseProcessor({ silent: true });
    }
    this.setData({ submitting: true, errorMessage: '', report: null });
    console.log('[TrainingPage] creating session...');
    request({
      url: '/training/sessions',
      method: 'POST',
      data: {
        programId: this.data.program.id,
        templateId: this.data.template.id,
        mode: 'full_set',
        difficulty: this.data.program.difficulty || 'beginner',
      },
    })
      .then((session) => {
        console.log('[TrainingPage] session created:', session && session.sessionId);
        this.setData({ session });
        this.createRuntime();
        if (this.runtime) {
          return this.runtime.start();
        }
        return null;
      })
      .then(() => {
        console.log('[TrainingPage] runtime started successfully');
        this.refreshCameraPermissionStatus();
        this.refreshProcessorRegistrationState();
        wx.showToast({ title: '训练已开始', icon: 'success' });
      })
      .catch((error) => {
        console.error('[TrainingPage] startTraining error:', error);
        this.setData({
          errorMessage: getErrorMessage(error, '创建训练会话失败，请稍后重试。'),
        });
      })
      .finally(() => {
        this.setData({ submitting: false });
      });
  },
  pauseTraining() {
    if (!this.runtime || !this.data.runtimeRunning) {
      wx.showToast({ title: '当前没有进行中的训练', icon: 'none' });
      return;
    }
    this.runtime.pause();
  },
  resumeTraining() {
    if (!this.runtime || !this.data.runtimePaused) {
      wx.showToast({ title: '当前训练不可继续', icon: 'none' });
      return;
    }
    this.runtime.resume();
  },
  finishTraining() {
    const { session } = this.data;
    if (!session || !session.sessionId || !this.runtime) {
      wx.showToast({ title: '请先开始训练', icon: 'none' });
      return;
    }
    const report = this.runtime.finish('manual_finish');
    this.submitTrainingResult(report, false);
  },
  submitTrainingResult(reportPayload, isAutoFinish) {
    const { session } = this.data;
    if (!session || !session.sessionId) {
      return;
    }
    if (this.autoSubmitting) {
      return;
    }
    this.autoSubmitting = true;
    this.setData({ runtimeSubmitting: true, errorMessage: '' });
    request({
      url: `/training/sessions/${session.sessionId}/complete`,
      method: 'POST',
      data: reportPayload,
    })
      .then((result) => {
        this.setData({
          session: {
            ...session,
            status: result.status,
            overallScore: result.overallScore,
            completedAt: result.completedAt,
          },
        });
        wx.showToast({ title: isAutoFinish ? '训练已自动结束' : '训练结果已提交', icon: 'success' });
        return request({ url: `/training/sessions/${session.sessionId}/report` });
      })
      .then((report) => {
        this.setData({ report });
      })
      .catch((error) => {
        this.setData({
          errorMessage: getErrorMessage(error, '提交训练结果失败，请稍后重试。'),
        });
      })
      .finally(() => {
        this.autoSubmitting = false;
        this.setData({ runtimeSubmitting: false });
      });
  },
  viewReport() {
    const { session } = this.data;
    if (!session || !session.sessionId) {
      wx.showToast({ title: '请先创建训练会话', icon: 'none' });
      return;
    }
    if (session.status !== 'completed') {
      wx.showToast({ title: '请先提交训练结果', icon: 'none' });
      return;
    }
    this.setData({ submitting: true, errorMessage: '' });
    request({ url: `/training/sessions/${session.sessionId}/report` })
      .then((report) => {
        this.setData({ report });
      })
      .catch((error) => {
        this.setData({
          errorMessage: getErrorMessage(error, '获取训练报告失败，请稍后重试。'),
        });
      })
      .finally(() => {
        this.setData({ submitting: false });
      });
  },
});