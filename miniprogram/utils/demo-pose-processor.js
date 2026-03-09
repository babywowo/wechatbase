const { LANDMARK_NAMES } = require('./pose-processor-registry');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createLandmark(x, y, z) {
  return {
    x: clamp(x, 0.02, 0.98),
    y: clamp(y, 0.02, 0.98),
    z: Number(z || 0),
    visibility: 0.96,
    presence: 0.96,
  };
}

function buildLandmarks(phase) {
  const landmarks = LANDMARK_NAMES.map(() => createLandmark(0.5, 0.5, 0));
  const shoulderY = 0.34;
  const hipY = 0.58;
  const kneeY = 0.75;
  const ankleY = 0.9;
  const shoulderOffset = 0.11;
  const hipOffset = 0.09;
  const armLift = 0.11 + Math.sin(phase) * 0.09;
  const armOpen = 0.12 + (Math.cos(phase * 0.7) + 1) * 0.08;
  const torsoTurn = Math.sin(phase * 0.6) * 0.05;
  const bendOffset = Math.max(0, Math.sin(phase * 0.45)) * 0.1;
  const heelLift = Math.max(0, Math.sin(phase * 0.8)) * 0.03;

  landmarks[0] = createLandmark(0.5 + torsoTurn * 0.7, 0.17 + bendOffset * 0.25, 0);
  landmarks[11] = createLandmark(0.5 - shoulderOffset, shoulderY + bendOffset * 0.2, 0);
  landmarks[12] = createLandmark(0.5 + shoulderOffset, shoulderY + bendOffset * 0.2, 0);
  landmarks[13] = createLandmark(0.5 - shoulderOffset - armOpen * 0.45, 0.44 - armLift * 0.35, 0);
  landmarks[14] = createLandmark(0.5 + shoulderOffset + armOpen * 0.45, 0.44 - armLift * 0.35, 0);
  landmarks[15] = createLandmark(0.5 - shoulderOffset - armOpen, 0.52 - armLift, 0);
  landmarks[16] = createLandmark(0.5 + shoulderOffset + armOpen, 0.52 - armLift, 0);
  landmarks[23] = createLandmark(0.5 - hipOffset, hipY + bendOffset * 0.45, 0);
  landmarks[24] = createLandmark(0.5 + hipOffset, hipY + bendOffset * 0.45, 0);
  landmarks[25] = createLandmark(0.46, kneeY + bendOffset * 0.35, 0);
  landmarks[26] = createLandmark(0.54, kneeY + bendOffset * 0.35, 0);
  landmarks[27] = createLandmark(0.46, ankleY - heelLift, 0);
  landmarks[28] = createLandmark(0.54, ankleY - heelLift, 0);
  landmarks[29] = createLandmark(0.455, 0.93 - heelLift, 0);
  landmarks[30] = createLandmark(0.545, 0.93 - heelLift, 0);
  landmarks[31] = createLandmark(0.44, 0.95 - heelLift, 0);
  landmarks[32] = createLandmark(0.56, 0.95 - heelLift, 0);
  return landmarks;
}

function createDemoPoseProcessor() {
  return {
    id: 'demo_pose_processor',
    name: 'demo_pose_processor',
    processorKind: 'demo',
    sourceHint: 'built_in_demo',
    processFrame(frame) {
      const timestamp = Date.now();
      const phase = timestamp / 520;
      const landmarks = buildLandmarks(phase);
      const qualityScore = 0.84 + Math.sin(phase * 0.45) * 0.05;
      return {
        landmarks,
        qualityScore,
        metrics: {
          postureScore: 0.83 + Math.sin(phase * 0.35) * 0.06,
          rhythmScore: 0.8 + Math.cos(phase * 0.4) * 0.06,
          stabilityScore: 0.82 + Math.sin(phase * 0.25) * 0.04,
        },
        tip: '当前为内置示例姿态处理器，用于联调真实 landmarks 驱动评分链路。',
        frameInfo: {
          width: frame && frame.width,
          height: frame && frame.height,
          generatedAt: timestamp,
        },
      };
    },
  };
}

module.exports = {
  createDemoPoseProcessor,
};