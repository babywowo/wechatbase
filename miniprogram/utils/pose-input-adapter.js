const { getProcessorName, normalizePoseResult, resolvePoseProcessor } = require('./pose-processor-registry');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function now() {
  return Date.now();
}

function callStatusCallback(callback, payload) {
  if (typeof callback === 'function') {
    callback(payload);
  }
}

function ensureCameraPermission() {
  return new Promise((resolve) => {
    let resolved = false;
    const safeResolve = (result) => {
      if (resolved) return;
      resolved = true;
      console.log('[PoseInputAdapter] ensureCameraPermission:', result.reason);
      resolve(result);
    };

    // Timeout to prevent hanging in DevTools or unsupported environments
    setTimeout(() => {
      safeResolve({ granted: false, reason: 'permission_check_timeout' });
    }, 5000);

    if (typeof wx === 'undefined' || typeof wx.getSetting !== 'function') {
      safeResolve({ granted: false, reason: 'wx_unavailable' });
      return;
    }

    wx.getSetting({
      success(res) {
        const granted = !!(res.authSetting && res.authSetting['scope.camera']);
        if (granted) {
          safeResolve({ granted: true, reason: 'already_authorized' });
          return;
        }

        if (typeof wx.authorize !== 'function') {
          safeResolve({ granted: false, reason: 'authorize_unavailable' });
          return;
        }

        wx.authorize({
          scope: 'scope.camera',
          success() {
            safeResolve({ granted: true, reason: 'authorized_now' });
          },
          fail() {
            safeResolve({ granted: false, reason: 'user_denied' });
          },
        });
      },
      fail() {
        safeResolve({ granted: false, reason: 'get_setting_failed' });
      },
    });
  });
}

function createPoseInputAdapter(options) {
  const runtimeFps = clamp(Number(options.runtimeFps || 10), 5, 15);
  const frameIntervalMs = Math.max(80, Math.round(1000 / runtimeFps));

  let callbacks = {
    onPose: null,
    onStatusChange: null,
  };
  let cameraContext = null;
  let frameListener = null;
  let processing = false;
  let lastProcessAt = 0;
  let diagFirstPoseLogged = false;
  let diagFrameLogCount = 0;

  const state = {
    status: 'idle',
    source: 'camera',
    effectiveMode: 'simulation',
    message: '等待启动相机输入。',
    cameraAuthorized: false,
    cameraActive: false,
    processorName: '',
    processorSource: '',
    processorKind: '',
    fallbackReason: '',
    frameCount: 0,
    poseCount: 0,
    landmarkCount: 0,
    frameWidth: 0,
    frameHeight: 0,
    lastFrameAt: 0,
    lastPoseAt: 0,
  };

  function getState() {
    return { ...state };
  }

  function setState(patch, shouldNotify) {
    Object.assign(state, patch);
    if (shouldNotify) {
      callStatusCallback(callbacks.onStatusChange, getState());
    }
  }

  function attach(nextCallbacks) {
    callbacks = {
      ...callbacks,
      ...(nextCallbacks || {}),
    };
  }

  function processFrame(frame) {
    const resolved = resolvePoseProcessor(options.poseProcessor);
    const processor = resolved.processor;
    if (!processor) {
      return Promise.resolve(null);
    }

    if (typeof processor.processFrame === 'function') {
      return Promise.resolve(processor.processFrame(frame));
    }

    if (typeof processor.detectPose === 'function') {
      return Promise.resolve(processor.detectPose(frame));
    }

    if (typeof processor === 'function') {
      return Promise.resolve(processor(frame));
    }

    return Promise.resolve(null);
  }

  function handleFrame(frame) {
    const currentAt = now();
    const resolved = resolvePoseProcessor(options.poseProcessor);
    const processor = resolved.processor;
    const hasProcessor = !!processor;
    setState({
      frameCount: state.frameCount + 1,
      frameWidth: Number((frame && frame.width) || 0),
      frameHeight: Number((frame && frame.height) || 0),
      lastFrameAt: currentAt,
      processorName: getProcessorName(processor),
      processorSource: resolved.source,
      processorKind: resolved.kind,
      effectiveMode: hasProcessor && state.effectiveMode === 'simulation' && state.fallbackReason === 'processor_unavailable'
        ? 'camera_frame'
        : hasProcessor
          ? state.effectiveMode
          : 'simulation',
      fallbackReason: hasProcessor
        ? (state.fallbackReason === 'processor_unavailable' ? '' : state.fallbackReason)
        : 'processor_unavailable',
      message: hasProcessor
        ? (state.effectiveMode === 'simulation' && state.fallbackReason === 'processor_unavailable'
          ? '相机帧输入已接通，等待 MediaPipe 姿态结果。'
          : state.message)
        : '相机帧输入已接通，但未检测到 MediaPipe 处理器，当前使用模拟评分。',
    }, false);

    if (!processor || processing || currentAt - lastProcessAt < frameIntervalMs) {
      return;
    }

    if (diagFrameLogCount < 3) {
      diagFrameLogCount += 1;
      console.log('[PoseInputAdapter] 开始处理帧 #' + state.frameCount, 'processor=' + getProcessorName(processor), 'source=' + resolved.source);
    }

    processing = true;
    lastProcessAt = currentAt;
    processFrame(frame)
      .then((result) => {
        processing = false;
        const normalizedResult = normalizePoseResult(result);
        const landmarks = Array.isArray(normalizedResult && normalizedResult.landmarks) ? normalizedResult.landmarks : [];
        if (!landmarks.length) {
          setState({
            effectiveMode: 'camera_frame',
            message: '相机帧输入已接通，暂未检测到姿态，请保持全身进入画面。',
            landmarkCount: 0,
            fallbackReason: '',
            processorName: getProcessorName(processor),
            processorSource: resolved.source,
            processorKind: resolved.kind,
          }, true);
          return;
        }

        const detectedAt = now();

        if (!diagFirstPoseLogged) {
          diagFirstPoseLogged = true;
          console.log('[PoseInputAdapter] 首次检测到姿态 landmarks:', landmarks.length, '个, processor=', resolved.source);
        }
        setState({
          effectiveMode: 'camera_mediapipe',
          message: '已接收到实时姿态结果。',
          poseCount: state.poseCount + 1,
          landmarkCount: landmarks.length,
          lastPoseAt: detectedAt,
          fallbackReason: '',
          processorName: getProcessorName(processor),
          processorSource: resolved.source,
          processorKind: resolved.kind,
        }, true);

        if (typeof callbacks.onPose === 'function') {
          callbacks.onPose({
            ...normalizedResult,
            detectedAt,
            frameWidth: state.frameWidth,
            frameHeight: state.frameHeight,
          });
        }
      })
      .catch((error) => {
        processing = false;
        console.error('pose processor failed', error);
        setState({
          effectiveMode: 'simulation',
          fallbackReason: 'processor_error',
          message: '姿态处理失败，当前已自动降级为模拟评分。',
          landmarkCount: 0,
          processorName: getProcessorName(processor),
          processorSource: resolved.source,
          processorKind: resolved.kind,
        }, true);
      });
  }

  async function start() {
    console.log('[PoseInputAdapter] start() called, current status:', state.status);
    if (state.status === 'running' || state.status === 'starting') {
      return { ok: true, state: getState(), fallbackRequired: state.effectiveMode !== 'camera_mediapipe' };
    }

    const initialResolved = resolvePoseProcessor(options.poseProcessor);
    setState({
      status: 'starting',
      message: '正在准备相机输入...',
      processorName: getProcessorName(initialResolved.processor),
      processorSource: initialResolved.source,
      processorKind: initialResolved.kind,
      fallbackReason: '',
    }, true);

    console.log('[PoseInputAdapter] checking camera permission...');
    const permission = await ensureCameraPermission();
    console.log('[PoseInputAdapter] camera permission result:', permission.reason);
    if (!permission.granted) {
      setState({
        status: 'permission_denied',
        cameraAuthorized: false,
        cameraActive: false,
        effectiveMode: 'simulation',
        fallbackReason: 'camera_permission_denied',
        message: '未获得相机权限，当前已降级为模拟评分。',
      }, true);
      return { ok: false, state: getState(), fallbackRequired: true, reason: 'camera_permission_denied' };
    }

    if (typeof wx === 'undefined' || typeof wx.createCameraContext !== 'function') {
      setState({
        status: 'unsupported',
        cameraAuthorized: true,
        cameraActive: false,
        effectiveMode: 'simulation',
        fallbackReason: 'camera_api_unavailable',
        message: '当前环境不支持相机帧监听，已降级为模拟评分。',
      }, true);
      return { ok: false, state: getState(), fallbackRequired: true, reason: 'camera_api_unavailable' };
    }

    try {
      cameraContext = (options.createCameraContext || wx.createCameraContext)();
      frameListener = cameraContext.onCameraFrame(handleFrame);
      if (frameListener && typeof frameListener.start === 'function') {
        frameListener.start();
      }
    } catch (error) {
      console.error('camera frame listener start failed', error);
      setState({
        status: 'camera_error',
        cameraAuthorized: true,
        cameraActive: false,
        effectiveMode: 'simulation',
        fallbackReason: 'camera_listener_failed',
        message: '相机帧监听启动失败，已降级为模拟评分。',
      }, true);
      return { ok: false, state: getState(), fallbackRequired: true, reason: 'camera_listener_failed' };
    }

    const resolved = resolvePoseProcessor(options.poseProcessor);
    const hasProcessor = !!resolved.processor;
    setState({
      status: 'running',
      cameraAuthorized: true,
      cameraActive: true,
      effectiveMode: hasProcessor ? 'camera_frame' : 'simulation',
      processorName: getProcessorName(resolved.processor),
      processorSource: resolved.source,
      processorKind: resolved.kind,
      fallbackReason: hasProcessor ? '' : 'processor_unavailable',
      message: hasProcessor ? '相机帧输入已接通，等待 MediaPipe 姿态结果。' : '相机帧输入已接通，但未检测到 MediaPipe 处理器，当前使用模拟评分。',
    }, true);

    return {
      ok: true,
      state: getState(),
      fallbackRequired: !hasProcessor,
      reason: hasProcessor ? '' : 'processor_unavailable',
    };
  }

  function stop() {
    if (frameListener && typeof frameListener.stop === 'function') {
      try {
        frameListener.stop();
      } catch (error) {
        console.warn('camera frame listener stop failed', error);
      }
    }

    frameListener = null;
    cameraContext = null;
    processing = false;
    setState({
      status: 'stopped',
      cameraActive: false,
      message: state.cameraAuthorized ? '已停止相机输入。' : '相机输入未启动。',
    }, true);
    return getState();
  }

  return {
    attach,
    start,
    stop,
    getState,
  };
}

module.exports = {
  createPoseInputAdapter,
};