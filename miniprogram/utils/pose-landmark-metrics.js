const LANDMARK_INDEX = {
  nose: 0,
  left_shoulder: 11,
  right_shoulder: 12,
  left_elbow: 13,
  right_elbow: 14,
  left_wrist: 15,
  right_wrist: 16,
  left_hip: 23,
  right_hip: 24,
  left_knee: 25,
  right_knee: 26,
  left_ankle: 27,
  right_ankle: 28,
};

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function round(value) { return Math.round(value); }
function average(values) { return values.length ? values.reduce((sum, item) => sum + item, 0) / values.length : 0; }
function point(items) { return { x: average(items.map((item) => item.x)), y: average(items.map((item) => item.y)) }; }
function distance(a, b) { return !a || !b ? 0 : Math.hypot(a.x - b.x, a.y - b.y); }
function normalizeUnit(value, fallback) { const n = Number(value); return Number.isFinite(n) ? clamp(n, 0, 1) : clamp(fallback, 0, 1); }
function getLandmark(landmarks, name) { return landmarks[LANDMARK_INDEX[name]] || null; }

function getMovement(currentLandmarks, previousLandmarks, names, scale) {
  if (!currentLandmarks || !previousLandmarks) { return 0.06; }
  const deltas = names.map((name) => distance(getLandmark(currentLandmarks, name), getLandmark(previousLandmarks, name)) / Math.max(scale, 0.08));
  return average(deltas);
}

function getFocusMetric(phaseId, values) {
  switch (phaseId) {
    case 'lift':
    case 'raise':
      return average([values.wristLift, values.symmetry, values.upright]);
    case 'open':
      return average([values.openRange, values.symmetry, values.upright]);
    case 'turn':
      return average([values.turnRange, values.upright, values.symmetry]);
    case 'swing':
      return average([values.swingRange, values.bendRange, values.symmetry]);
    case 'bend':
      return average([values.bendRange, values.symmetry]);
    case 'punch':
      return average([values.punchRange, values.upright, values.symmetry]);
    case 'rise':
      return average([values.heelRise, values.upright, values.symmetry]);
    case 'recover':
    case 'prepare':
    default:
      return average([values.upright, values.symmetry, values.visibility]);
  }
}

function isPreparePhase(phaseId) {
  return phaseId === 'prepare';
}

function isRecoverPhase(phaseId) {
  return phaseId === 'recover';
}

function getPrimaryActivation(phaseId, values) {
  switch (phaseId) {
    case 'lift':
    case 'raise':
      return values.wristLift;
    case 'open':
      return values.openRange;
    case 'turn':
      return values.turnRange;
    case 'swing':
      return values.swingRange;
    case 'bend':
      return values.bendRange;
    case 'punch':
      return values.punchRange;
    case 'rise':
      return values.heelRise;
    default:
      return average([values.focusActivation, values.upright, values.symmetry]);
  }
}

function getMovementSuitability(phaseId, movement) {
  const target = isPreparePhase(phaseId) || isRecoverPhase(phaseId) ? 0.04 : 0.09;
  return clamp(1 - Math.abs(movement - target) / 0.12, 0, 1);
}

function getPhaseScore(phase, values, context) {
  const phaseId = phase.id || 'prepare';
  const activation = getPrimaryActivation(phaseId, values);
  const focusMetric = getFocusMetric(phaseId, values);
  const movementSuitability = getMovementSuitability(phaseId, values.movement);

  if (isPreparePhase(phaseId)) {
    return average([
      values.visibility,
      values.upright,
      values.symmetry,
      clamp(1 - activation, 0, 1),
      clamp(1 - values.movement / 0.18, 0, 1),
    ]);
  }

  if (isRecoverPhase(phaseId)) {
    return average([
      values.visibility,
      values.upright,
      values.symmetry,
      clamp(1 - activation * 0.85, 0, 1),
      clamp(1 - values.movement / 0.2, 0, 1),
      context.mainPhaseReached ? 1 : 0.25,
      clamp((context.actionProgress - 0.42) / 0.35, 0, 1),
    ]);
  }

  return average([
    focusMetric,
    movementSuitability,
    values.visibility,
    values.upright,
    values.symmetry,
  ]);
}

function buildPhaseCandidates(phases, values, context) {
  return phases.map((phase, index) => ({
    phaseId: phase.id || `phase_${index + 1}`,
    phaseName: phase.name || `阶段 ${index + 1}`,
    phaseIndex: index,
    score: getPhaseScore(phase, values, context),
  }));
}

function buildQualitySummary(action, phaseDecision, values, qualityUnit) {
  const parts = [];
  if (phaseDecision && phaseDecision.phaseName) {
    parts.push(`阶段候选“${phaseDecision.phaseName}”`);
  }

  if (phaseDecision.phaseConfidence >= 0.74) {
    parts.push('阶段识别较稳定');
  } else if (phaseDecision.phaseConfidence >= 0.58) {
    parts.push('阶段识别正在收敛');
  } else {
    parts.push('阶段识别仍需继续确认');
  }

  if (qualityUnit < 0.62 || values.visibility < 0.62) {
    parts.push('优先保证全身完整入镜');
  } else if (values.symmetry < 0.58) {
    parts.push('左右对称仍需加强');
  } else if (values.focusActivation < 0.42) {
    parts.push('动作展开度还可以再充分一些');
  } else {
    parts.push('当前动作特征较清晰');
  }

  return `${action.name}：${parts.join('，')}。`;
}

function buildTip(action, phase, values) {
  if (values.visibility < 0.62) { return '请保持头肩胯与关键手脚尽量完整入镜。'; }
  if (values.symmetry < 0.58) { return '注意左右两侧发力更均衡，避免高低肩或重心偏移。'; }
  switch (phase.id) {
    case 'lift':
    case 'raise': return `${action.name}：再向上延展双臂，保持肩颈放松。`;
    case 'open': return `${action.name}：双臂可再舒展一些，胸廓保持打开。`;
    case 'turn': return `${action.name}：转体时保持骨盆稳定，头颈缓慢带动。`;
    case 'swing': return `${action.name}：摆动时重心连贯移动，避免突然停顿。`;
    case 'bend': return `${action.name}：俯身时从髋部折叠，腰背尽量拉长。`;
    case 'punch': return `${action.name}：出拳时肘腕方向一致，收拳保持稳定。`;
    case 'rise': return `${action.name}：提踵时保持身体竖直，缓起缓落。`;
    case 'recover': return `${action.name}：回收阶段保持连贯，不要骤停。`;
    default: return `${action.name}：先稳住起势，呼吸和动作保持同步。`;
  }
}

function evaluatePoseFrame(options) {
  const poseResult = options.poseResult || {};
  const landmarks = Array.isArray(poseResult.landmarks) ? poseResult.landmarks : [];
  if (!landmarks.length) { return null; }

  const phase = options.phase || { id: 'prepare', name: '起势' };
  const phases = Array.isArray(options.phases) && options.phases.length ? options.phases : [phase];
  const action = options.action || { name: '当前动作', keyJoints: [] };
  const previousPose = options.previousPose || null;
  const metrics = poseResult.metrics || {};
  const actionProgress = clamp(Number(options.actionProgress || 0), 0, 1.2);
  const actionRuntime = options.actionRuntime || {};
  const nose = getLandmark(landmarks, 'nose');
  const leftShoulder = getLandmark(landmarks, 'left_shoulder');
  const rightShoulder = getLandmark(landmarks, 'right_shoulder');
  const leftHip = getLandmark(landmarks, 'left_hip');
  const rightHip = getLandmark(landmarks, 'right_hip');
  const leftWrist = getLandmark(landmarks, 'left_wrist');
  const rightWrist = getLandmark(landmarks, 'right_wrist');
  const leftElbow = getLandmark(landmarks, 'left_elbow');
  const rightElbow = getLandmark(landmarks, 'right_elbow');
  const leftAnkle = getLandmark(landmarks, 'left_ankle');
  const rightAnkle = getLandmark(landmarks, 'right_ankle');
  const shoulderCenter = point([leftShoulder, rightShoulder].filter(Boolean));
  const hipCenter = point([leftHip, rightHip].filter(Boolean));
  const shoulderWidth = Math.max(distance(leftShoulder, rightShoulder), 0.08);
  const hipWidth = Math.max(distance(leftHip, rightHip), 0.08);
  const torsoHeight = Math.max(distance(shoulderCenter, hipCenter), 0.12);
  const keyJoints = (action.keyJoints && action.keyJoints.length ? action.keyJoints : ['left_wrist', 'right_wrist', 'left_shoulder', 'right_shoulder'])
    .filter((name) => LANDMARK_INDEX[name] != null);
  const movement = getMovement(landmarks, previousPose && previousPose.landmarks, keyJoints, shoulderWidth);

  const visibility = average(keyJoints.map((name) => {
    const item = getLandmark(landmarks, name);
    return normalizeUnit(item && ((item.visibility + item.presence) / 2), 0.84);
  }));
  const symmetry = 1 - clamp((Math.abs((leftShoulder && leftShoulder.y) - (rightShoulder && rightShoulder.y)) + Math.abs((leftHip && leftHip.y) - (rightHip && rightHip.y))) / 0.35, 0, 1);
  const upright = 1 - clamp(Math.abs(shoulderCenter.x - hipCenter.x) / shoulderWidth, 0, 1);
  const wristLift = clamp(((shoulderCenter.y - average([(leftWrist && leftWrist.y) || shoulderCenter.y, (rightWrist && rightWrist.y) || shoulderCenter.y])) + torsoHeight * 0.4) / (torsoHeight * 1.3), 0, 1);
  const openRange = clamp(distance(leftWrist, rightWrist) / (shoulderWidth * 2.1), 0, 1);
  const turnRange = clamp(Math.abs(((nose && nose.x) || shoulderCenter.x) - hipCenter.x) / (shoulderWidth * 0.7), 0, 1);
  const swingRange = clamp(Math.abs(((nose && nose.x) || hipCenter.x) - hipCenter.x) / (hipWidth * 0.8), 0, 1);
  const bendRange = clamp((average([(leftWrist && leftWrist.y) || hipCenter.y, (rightWrist && rightWrist.y) || hipCenter.y]) - hipCenter.y) / (torsoHeight * 0.95), 0, 1);
  const punchRange = clamp(average([distance(leftWrist, leftElbow), distance(rightWrist, rightElbow)]) / (shoulderWidth * 1.15), 0, 1);
  const previousLeftAnkle = previousPose ? getLandmark(previousPose.landmarks || [], 'left_ankle') : null;
  const previousRightAnkle = previousPose ? getLandmark(previousPose.landmarks || [], 'right_ankle') : null;
  const heelRise = clamp(((average([(previousLeftAnkle && previousLeftAnkle.y) || (leftAnkle && leftAnkle.y) || 0, (previousRightAnkle && previousRightAnkle.y) || (rightAnkle && rightAnkle.y) || 0]) - average([(leftAnkle && leftAnkle.y) || 0, (rightAnkle && rightAnkle.y) || 0])) + 0.04) / 0.12, 0, 1);
  const focusActivation = Math.max(wristLift, openRange, turnRange, swingRange, bendRange, punchRange, heelRise);
  const values = {
    visibility,
    symmetry,
    upright,
    wristLift,
    openRange,
    turnRange,
    swingRange,
    bendRange,
    punchRange,
    heelRise,
    movement,
    focusActivation,
  };
  const focusMetric = getFocusMetric(phase.id, values);
  const postureUnit = metrics.postureScore != null ? normalizeUnit(metrics.postureScore, focusMetric) : average([visibility, symmetry, upright, focusMetric]);
  const rhythmTarget = phase.id === 'prepare' || phase.id === 'recover' ? 0.045 : 0.09;
  const rhythmFallback = clamp(1 - Math.abs(movement - rhythmTarget) / 0.12, 0, 1);
  const rhythmUnit = metrics.rhythmScore != null ? normalizeUnit(metrics.rhythmScore, rhythmFallback) : average([rhythmFallback, visibility, focusMetric]);
  const stabilityFallback = average([symmetry, upright, clamp(1 - movement / 0.22, 0, 1)]);
  const stabilityUnit = metrics.stabilityScore != null ? normalizeUnit(metrics.stabilityScore, stabilityFallback) : average([stabilityFallback, visibility]);
  const qualityUnit = poseResult.qualityScore != null ? normalizeUnit(poseResult.qualityScore, average([postureUnit, rhythmUnit, stabilityUnit])) : average([postureUnit, rhythmUnit, stabilityUnit]);
  const phaseCandidates = buildPhaseCandidates(phases, values, {
    mainPhaseReached: !!actionRuntime.mainPhaseReached,
    actionProgress,
  });
  const sortedCandidates = phaseCandidates.slice().sort((a, b) => b.score - a.score);
  const bestPhase = sortedCandidates[0] || { phaseId: phase.id, phaseName: phase.name, phaseIndex: 0, score: 0 };
  const secondPhase = sortedCandidates[1] || { score: 0 };
  const phaseConfidence = clamp(bestPhase.score * 0.72 + Math.max(0, bestPhase.score - secondPhase.score) * 0.55, 0, 0.99);
  const recoverCandidate = phaseCandidates.find((item) => isRecoverPhase(item.phaseId));
  const actionCompletionScore = average([
    recoverCandidate ? recoverCandidate.score : 0,
    actionRuntime.mainPhaseReached ? 1 : 0,
    clamp((actionProgress - 0.52) / 0.28, 0, 1),
    clamp(1 - focusActivation * 0.8, 0, 1),
  ]);
  const phaseDecision = {
    phaseId: bestPhase.phaseId,
    phaseName: bestPhase.phaseName,
    phaseIndex: bestPhase.phaseIndex,
    phaseConfidence,
  };
  const selectedPhase = phases[phaseDecision.phaseIndex] || phase;

  return {
    postureScore: round(clamp(postureUnit, 0.45, 0.99) * 100),
    rhythmScore: round(clamp(rhythmUnit, 0.45, 0.99) * 100),
    stabilityScore: round(clamp(stabilityUnit, 0.45, 0.99) * 100),
    qualityScore: clamp(qualityUnit, 0.45, 0.99),
    landmarkCount: landmarks.length,
    focusMetric,
    actionCompletionScore,
    phaseCandidates,
    phaseDecision,
    qualitySummary: buildQualitySummary(action, phaseDecision, values, qualityUnit),
    tip: poseResult.tip || buildTip(action, selectedPhase, values),
  };
}

module.exports = {
  evaluatePoseFrame,
};