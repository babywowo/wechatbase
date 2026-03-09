function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const LANDMARK_NAMES = [
  'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer', 'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear', 'mouth_left', 'mouth_right', 'left_shoulder', 'right_shoulder', 'left_elbow',
  'right_elbow', 'left_wrist', 'right_wrist', 'left_pinky', 'right_pinky', 'left_index', 'right_index',
  'left_thumb', 'right_thumb', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
  'left_heel', 'right_heel', 'left_foot_index', 'right_foot_index',
];

function getAppGlobalData() {
  try {
    const app = typeof getApp === 'function' ? getApp() : null;
    return app && app.globalData ? app.globalData : null;
  } catch (error) {
    return null;
  }
}

function getProcessorName(processor) {
  if (!processor) {
    return '';
  }
  return processor.name || processor.id || processor.processorName || 'external_pose_processor';
}

function getPoseProcessor() {
  return resolvePoseProcessor().processor;
}

function resolvePoseProcessor(explicitProcessor) {
  if (explicitProcessor) {
    return { processor: explicitProcessor, source: 'explicit_option', kind: getProcessorKind(explicitProcessor) };
  }
  const globalData = getAppGlobalData();
  if (globalData && globalData.mediaPipePoseProcessor) {
    return { processor: globalData.mediaPipePoseProcessor, source: 'app.globalData.mediaPipePoseProcessor', kind: getProcessorKind(globalData.mediaPipePoseProcessor) };
  }
  if (globalData && globalData.poseProcessor) {
    return { processor: globalData.poseProcessor, source: 'app.globalData.poseProcessor', kind: getProcessorKind(globalData.poseProcessor) };
  }
  if (typeof globalThis !== 'undefined' && globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__) {
    return { processor: globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__, source: 'globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__', kind: getProcessorKind(globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__) };
  }
  if (typeof globalThis !== 'undefined' && globalThis.__BADUANJIN_POSE_PROCESSOR__) {
    return { processor: globalThis.__BADUANJIN_POSE_PROCESSOR__, source: 'globalThis.__BADUANJIN_POSE_PROCESSOR__', kind: getProcessorKind(globalThis.__BADUANJIN_POSE_PROCESSOR__) };
  }
  return { processor: null, source: '', kind: '' };
}

function getProcessorKind(processor) {
  if (!processor) {
    return '';
  }
  if (processor.processorKind) {
    return processor.processorKind;
  }
  if (processor.isDemoProcessor) {
    return 'demo';
  }
  return 'external';
}

function registerPoseProcessor(processor, options) {
  const alias = options && options.alias === 'poseProcessor' ? 'poseProcessor' : 'mediaPipePoseProcessor';
  const globalData = getAppGlobalData();
  if (globalData) {
    globalData[alias] = processor;
    if (!globalData.mediaPipePoseProcessor) {
      globalData.mediaPipePoseProcessor = processor;
    }
    if (!globalData.poseProcessor) {
      globalData.poseProcessor = processor;
    }
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__ = processor;
    globalThis.__BADUANJIN_POSE_PROCESSOR__ = processor;
  }
  return processor;
}

function clearPoseProcessor() {
  const globalData = getAppGlobalData();
  if (globalData) {
    globalData.mediaPipePoseProcessor = null;
    globalData.poseProcessor = null;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.__BADUANJIN_MEDIAPIPE_PROCESSOR__ = null;
    globalThis.__BADUANJIN_POSE_PROCESSOR__ = null;
  }
}

function normalizeConfidence(value, fallback) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return clamp(fallback == null ? 0.85 : fallback, 0, 1);
  }
  return numericValue > 1 ? clamp(numericValue / 100, 0, 1) : clamp(numericValue, 0, 1);
}

function normalizeMetric(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return null;
  }
  return numericValue > 1 ? clamp(numericValue / 100, 0, 1) : clamp(numericValue, 0, 1);
}

function normalizeLandmark(item, index) {
  if (Array.isArray(item)) {
    return {
      name: LANDMARK_NAMES[index] || `landmark_${index}`,
      x: Number(item[0] || 0),
      y: Number(item[1] || 0),
      z: Number(item[2] || 0),
      visibility: normalizeConfidence(item[3], 0.85),
      presence: normalizeConfidence(item[4], item[3]),
    };
  }

  return {
    name: item && (item.name || item.id) ? item.name || item.id : LANDMARK_NAMES[index] || `landmark_${index}`,
    x: Number((item && item.x) || 0),
    y: Number((item && item.y) || 0),
    z: Number((item && item.z) || 0),
    visibility: normalizeConfidence(item && (item.visibility != null ? item.visibility : item.score), 0.85),
    presence: normalizeConfidence(item && (item.presence != null ? item.presence : item.score), item && item.visibility),
  };
}

function normalizePoseResult(result) {
  if (!result) {
    return null;
  }
  const rawLandmarks = Array.isArray(result.landmarks)
    ? result.landmarks
    : Array.isArray(result.poseLandmarks)
      ? result.poseLandmarks
      : Array.isArray(result.keypoints)
        ? result.keypoints
        : [];

  const metrics = result.metrics || {};
  return {
    ...result,
    landmarks: rawLandmarks.slice(0, LANDMARK_NAMES.length).map(normalizeLandmark),
    landmarkNames: LANDMARK_NAMES,
    qualityScore: normalizeMetric(result.qualityScore),
    metrics: {
      ...metrics,
      postureScore: normalizeMetric(metrics.postureScore),
      rhythmScore: normalizeMetric(metrics.rhythmScore),
      stabilityScore: normalizeMetric(metrics.stabilityScore),
    },
    tip: result.tip || result.message || '',
    processorKind: result.processorKind || getProcessorKind(result),
  };
}

module.exports = {
  LANDMARK_NAMES,
  clearPoseProcessor,
  getPoseProcessor,
  getProcessorKind,
  getProcessorName,
  normalizePoseResult,
  registerPoseProcessor,
  resolvePoseProcessor,
};