const {
  buildBlazePoseDetectorCandidates,
  configureWechatTfjsRuntime,
  requireMiniProgramModule,
  resolveBlazePoseModelType,
} = require('./wechat-tfjs-plugin-runtime');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toFrameBytes(data) {
  if (!data) {
    return null;
  }
  if (data instanceof Uint8Array) {
    return data;
  }
  if (typeof ArrayBuffer !== 'undefined' && data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (data.buffer instanceof ArrayBuffer) {
    return new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength || data.length || 0);
  }
  return null;
}

function createCameraFrameTensor(tf, frame) {
  const width = Number((frame && frame.width) || 0);
  const height = Number((frame && frame.height) || 0);
  const bytes = toFrameBytes(frame && frame.data);

  if (!width || !height || !bytes || !bytes.length) {
    throw new Error('相机帧数据不完整，无法转换为 Tensor3D。');
  }

  const pixelCount = width * height;
  const channels = bytes.length / pixelCount;
  if (channels !== 3 && channels !== 4) {
    throw new Error(`暂不支持当前相机帧通道数：${channels || 0}`);
  }

  return tf.tidy(() => {
    const imageTensor = tf.tensor3d(bytes, [height, width, channels], 'int32');
    return channels === 4 ? imageTensor.slice([0, 0, 0], [height, width, 3]) : imageTensor;
  });
}

function normalizeKeypoint(item, index) {
  const score = Number((item && item.score) || 0);
  const visibility = Number(item && item.visibility != null ? item.visibility : score);
  const presence = Number(item && item.presence != null ? item.presence : visibility);
  return {
    name: item && item.name ? item.name : `landmark_${index}`,
    x: Number((item && item.x) || 0),
    y: Number((item && item.y) || 0),
    z: Number((item && item.z) || 0),
    score,
    visibility: clamp(visibility, 0, 1),
    presence: clamp(presence, 0, 1),
  };
}

function buildTip(qualityScore, landmarkCount) {
  if (!landmarkCount) {
    return '暂未检测到完整人体，请保持全身进入画面并正对镜头。';
  }
  if (qualityScore >= 0.8) {
    return '已接入真实 BlazePose 姿态结果，继续保持当前站位。';
  }
  if (qualityScore >= 0.55) {
    return '已检测到姿态，请尽量保证头肩髋膝踝完整入镜。';
  }
  return '姿态识别质量较低，请拉开距离并保持光线稳定。';
}

function normalizePoseResult(pose, options) {
  const keypoints = Array.isArray(pose && pose.keypoints) ? pose.keypoints.map(normalizeKeypoint) : [];
  const landmarkCount = keypoints.length;
  const visibleCount = keypoints.filter((item) => item.score >= 0.35).length;
  const visibleRatio = landmarkCount ? visibleCount / landmarkCount : 0;
  const poseScore = Number((pose && pose.score) || 0);
  const qualityScore = clamp(landmarkCount ? (visibleRatio * 0.7 + poseScore * 0.3) : 0, 0, 1);

  return {
    landmarks: keypoints,
    keypoints,
    keypoints3D: Array.isArray(pose && pose.keypoints3D) ? pose.keypoints3D : [],
    score: poseScore,
    qualityScore,
    tip: buildTip(qualityScore, landmarkCount),
    processorKind: 'external',
    processorName: options.processorName,
    runtime: 'tfjs',
    backendName: options.backendName,
    modelType: options.modelType,
  };
}

function getFirstErrorMessage(errors) {
  const firstError = Array.isArray(errors) && errors.length ? errors[0] : null;
  if (firstError && firstError.message) {
    return firstError.message;
  }
  return '未知错误';
}

function createWechatBlazePoseProcessor(options) {
  const processorOptions = options || {};
  const processorName = processorOptions.name || 'wechat_blazepose_tfjs';

  let runtimeInfo = null;
  let detector = null;
  let detectorMeta = null;
  let detectorPromise = null;
  let disposed = false;
  let lastError = null;

  async function ensureReady() {
    if (disposed) {
      throw new Error('真实姿态处理器已释放，请重新初始化。');
    }
    if (detector) {
      return detector;
    }
    if (detectorPromise) {
      return detectorPromise;
    }

    detectorPromise = (async () => {
      const poseDetection = requireMiniProgramModule('@tensorflow-models/pose-detection');
      runtimeInfo = await configureWechatTfjsRuntime(processorOptions.runtimeOptions);

      const detectorPlan = buildBlazePoseDetectorCandidates(processorOptions);
      const errors = [];
      for (let i = 0; i < detectorPlan.candidates.length; i += 1) {
        const candidate = detectorPlan.candidates[i];
        try {
          detector = await poseDetection.createDetector(
            poseDetection.SupportedModels.BlazePose,
            candidate.config,
          );
          detectorMeta = {
            source: candidate.label,
            modelType: candidate.config.modelType,
            backendName: runtimeInfo.backendName,
          };
          lastError = null;
          return detector;
        } catch (error) {
          errors.push(error);
        }
      }

      lastError = new Error(`BlazePose 模型加载失败：${getFirstErrorMessage(errors)}`);
      throw lastError;
    })()
      .catch((error) => {
        detectorPromise = null;
        throw error;
      });

    return detectorPromise;
  }

  async function processFrame(frame) {
    const currentDetector = await ensureReady();
    const tf = runtimeInfo && runtimeInfo.tf;
    if (!tf) {
      throw new Error('tfjs 运行时尚未初始化完成，请先完成真实处理器初始化。');
    }
    const imageTensor = createCameraFrameTensor(tf, frame);

    try {
      const poses = await currentDetector.estimatePoses(
        imageTensor,
        { flipHorizontal: processorOptions.flipHorizontal !== false },
        Date.now(),
      );
      return normalizePoseResult(poses && poses[0], {
        processorName,
        backendName: detectorMeta && detectorMeta.backendName,
        modelType: detectorMeta && detectorMeta.modelType
          ? detectorMeta.modelType
          : resolveBlazePoseModelType(processorOptions.modelType),
      });
    } finally {
      imageTensor.dispose();
    }
  }

  function dispose() {
    disposed = true;
    if (detector && typeof detector.dispose === 'function') {
      detector.dispose();
    }
    detector = null;
    detectorPromise = null;
  }

  function getDebugState() {
    return {
      processorName,
      ready: !!detector,
      modelSource: detectorMeta ? detectorMeta.source : '',
      modelType: detectorMeta ? detectorMeta.modelType : resolveBlazePoseModelType(processorOptions.modelType),
      backendName: detectorMeta ? detectorMeta.backendName : '',
      lastErrorMessage: lastError && lastError.message ? lastError.message : '',
    };
  }

  return {
    id: processorName,
    name: processorName,
    processorName,
    processorKind: 'external',
    ensureReady,
    processFrame,
    dispose,
    getDebugState,
  };
}

module.exports = {
  createWechatBlazePoseProcessor,
};