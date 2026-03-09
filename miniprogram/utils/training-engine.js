const { evaluatePoseFrame } = require('./pose-landmark-metrics');

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value) {
  return Math.round(value);
}

function average(values) {
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, item) => sum + item, 0) / values.length;
}

function normalizeUnitScore(value, fallback) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return clamp(fallback, 0, 1);
  }
  if (numericValue > 1) {
    return clamp(numericValue / 100, 0, 1);
  }
  return clamp(numericValue, 0, 1);
}

function pickDifficultyProfile(template, difficulty) {
  const profiles = Array.isArray(template.difficultyProfiles) ? template.difficultyProfiles : [];
  return profiles.find((item) => item.level === difficulty) || profiles[0] || {
    level: difficulty || 'beginner',
    postureTolerance: 0.72,
    rhythmTolerance: 0.7,
  };
}

function getActionDurationMs(action) {
  const expected = Number(action.expectedDurationSec || 0);
  return clamp(expected * 40, 3000, 6000);
}

function createActionRecord() {
  return {
    posture: [],
    rhythm: [],
    stability: [],
    quality: [],
    phaseConfidence: [],
    phaseVisits: {},
    phaseDriveModes: { landmarks: 0, time_fallback: 0 },
    livePoseFrameCount: 0,
    lastTip: '',
    completedBy: 'time_fallback',
  };
}

function createActionRuntimeState() {
  return {
    pendingPhaseIndex: null,
    stableCount: 0,
    mainPhaseReached: false,
    focusPeak: 0,
  };
}

function isPreparePhase(phaseId) {
  return phaseId === 'prepare';
}

function isRecoverPhase(phaseId) {
  return phaseId === 'recover';
}

function getTimeFallbackPhaseIndex(phases, actionElapsedMs, actionDurationMs) {
  if (!phases.length || !actionDurationMs) {
    return 0;
  }
  const progress = clamp(actionElapsedMs / actionDurationMs, 0, 1.2);
  if (phases.length === 1) {
    return 0;
  }
  if (phases.length === 2) {
    return progress >= 0.55 ? 1 : 0;
  }
  if (progress < 0.2) {
    return 0;
  }
  if (progress >= 0.72) {
    return phases.length - 1;
  }
  return 1;
}

function getQualityText(qualityScore, qualityGateMin) {
  if (qualityScore < qualityGateMin) {
    return '需调整';
  }
  if (qualityScore < qualityGateMin + 0.12) {
    return '一般';
  }
  if (qualityScore < qualityGateMin + 0.22) {
    return '稳定';
  }
  return '优秀';
}

function buildTip(actionName, phaseName, qualityScore, qualityGateMin) {
  if (qualityScore < qualityGateMin) {
    return '请保持全身入镜，并让动作放慢一些以便识别。';
  }
  if (phaseName === '起势') {
    return `${actionName}：先稳住起势，肩颈放松。`;
  }
  if (phaseName === '回收') {
    return `${actionName}：注意回收连贯，避免突然停顿。`;
  }
  return `${actionName}：当前在“${phaseName}”阶段，保持动作舒展和呼吸稳定。`;
}

function buildActionQualitySummary(actionName, phaseName, inputMode) {
  if (inputMode === 'camera_mediapipe') {
    return `${actionName}：当前阶段为“${phaseName}”，正在等待更稳定的姿态特征确认。`;
  }
  return `${actionName}：当前为模拟评分模式，阶段按模板节奏推进。`;
}

function createTrainingEngine(options) {
  const template = options.template || { actions: [] };
  const actions = Array.isArray(template.actions) ? template.actions : [];
  const difficulty = options.difficulty || 'beginner';
  const profile = pickDifficultyProfile(template, difficulty);
  const scoringConfig = template.scoringConfig || {};
  const qualityGateMin = Number(scoringConfig.qualityGateMin || 0.6);
  const tickMs = Number(template.scoreRefreshIntervalMs || 500);
  const totalDurationMs = actions.reduce((sum, action) => sum + getActionDurationMs(action), 0);
  const inputAdapter = options.inputAdapter || null;

  let timer = null;
  let isFinished = false;
  let previousPose = null;
  let latestPose = null;
  let diagLastLogAt = 0;
  let diagLandmarkFirstAt = 0;
  const actionRecords = actions.map(() => createActionRecord());
  const actionRuntimeStates = actions.map(() => createActionRuntimeState());
  const actionReports = [];

  const state = {
    status: 'idle',
    currentActionIndex: 0,
    currentPhaseIndex: 0,
    elapsedMs: 0,
    actionElapsedMs: 0,
    frameCount: 0,
    overallScore: 0,
    postureScore: 0,
    rhythmScore: 0,
    stabilityScore: 0,
    qualityScore: 0,
    qualityText: '未开始',
    progressPercent: 0,
    currentTip: '等待开始训练',
    completedActionCount: 0,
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
    actionQualitySummary: '等待开始训练',
  };

  function syncInputState() {
    if (!inputAdapter || typeof inputAdapter.getState !== 'function') {
      return;
    }

    const inputState = inputAdapter.getState() || {};
    state.inputMode = inputState.effectiveMode || 'simulation';
    state.inputSource = inputState.source || 'camera';
    state.inputStatus = inputState.status || 'idle';
    state.inputMessage = inputState.message || '输入状态未更新。';
    state.inputFrameCount = Number(inputState.frameCount || 0);
    state.poseFrameCount = Number(inputState.poseCount || 0);
    state.landmarkCount = Number(inputState.landmarkCount || 0);
    state.cameraAuthorized = !!inputState.cameraAuthorized;
    state.cameraActive = !!inputState.cameraActive;
    state.processorName = inputState.processorName || '';
    state.processorSource = inputState.processorSource || '';
    state.processorKind = inputState.processorKind || '';
    state.poseDetected = state.poseFrameCount > 0 || !!latestPose;
  }

  function handlePose(poseResult) {
    previousPose = latestPose;
    latestPose = poseResult;
    syncInputState();
    state.poseDetected = true;
  }

  function attachInputAdapter() {
    if (!inputAdapter || typeof inputAdapter.attach !== 'function') {
      return;
    }

    inputAdapter.attach({
      onPose: handlePose,
      onStatusChange: () => {
        syncInputState();
        if (state.status === 'running' || state.status === 'paused') {
          emitTick();
        }
      },
    });
    syncInputState();
  }

  function getCurrentAction() {
    return actions[state.currentActionIndex] || null;
  }

  function getCurrentPhase(action) {
    const phases = Array.isArray(action && action.phases) ? action.phases : [];
    return phases[state.currentPhaseIndex] || phases[0] || { id: 'default', name: '动作进行中' };
  }

  function buildSnapshot() {
    const action = getCurrentAction();
    const phase = getCurrentPhase(action);
    return {
      status: state.status,
      currentActionIndex: state.currentActionIndex,
      currentActionName: action ? action.name : '训练已结束',
      currentPhaseName: action ? phase.name : '已完成',
      elapsedMs: state.elapsedMs,
      elapsedSec: round(state.elapsedMs / 1000),
      frameCount: state.frameCount,
      overallScore: state.overallScore,
      postureScore: state.postureScore,
      rhythmScore: state.rhythmScore,
      stabilityScore: state.stabilityScore,
      qualityScore: state.qualityScore,
      qualityText: state.qualityText,
      progressPercent: state.progressPercent,
      currentTip: state.currentTip,
      completedActionCount: state.completedActionCount,
      totalActionCount: actions.length,
      difficulty: profile.level,
      inputMode: state.inputMode,
      inputSource: state.inputSource,
      inputStatus: state.inputStatus,
      inputMessage: state.inputMessage,
      inputFrameCount: state.inputFrameCount,
      poseFrameCount: state.poseFrameCount,
      landmarkCount: state.landmarkCount,
      cameraAuthorized: state.cameraAuthorized,
      cameraActive: state.cameraActive,
      poseDetected: state.poseDetected,
      processorName: state.processorName,
      processorSource: state.processorSource,
      processorKind: state.processorKind,
      phaseConfidence: state.phaseConfidence,
      phaseCandidateName: state.phaseCandidateName,
      phaseDriveMode: state.phaseDriveMode,
      scoreDriver: state.scoreDriver,
      actionQualitySummary: state.actionQualitySummary,
    };
  }

  function emitTick() {
    if (typeof options.onTick === 'function') {
      options.onTick(buildSnapshot());
    }
  }

  function finalizeActionRecord(actionIndex) {
    const action = actions[actionIndex];
    const record = actionRecords[actionIndex];
    if (!action || !record || !record.posture.length) {
      return;
    }

    const score = round(average([
      average(record.posture),
      average(record.rhythm),
      average(record.stability),
    ]));
    const qualityScore = round(average(record.quality));
    const phaseConfidence = round(average(record.phaseConfidence));
    const phaseCoverage = Object.keys(record.phaseVisits).length;
    const driverByLandmarks = record.livePoseFrameCount > 0 && record.phaseDriveModes.landmarks >= record.phaseDriveModes.time_fallback;
    const driverText = record.livePoseFrameCount
      ? (driverByLandmarks ? '阶段推进以姿态特征为主' : '阶段推进仍有较多时间兜底')
      : '当前主要为模拟评分节奏';
    const confidenceText = phaseConfidence >= 72
      ? '阶段识别较稳定'
      : (phaseConfidence >= 58 ? '阶段识别基本收敛' : '阶段识别仍需加强');
    const completionText = record.completedBy === 'landmarks'
      ? '动作收势已被姿态特征确认'
      : '动作结束由节奏兜底确认';

    actionReports[actionIndex] = {
      actionId: action.id,
      actionName: action.name,
      score,
      feedback: `${confidenceText}，${driverText}；已覆盖 ${phaseCoverage || 1} 个阶段，质量约 ${qualityScore} 分，${completionText}。`,
    };
  }

  function updateAggregatedScores() {
    const posture = [];
    const rhythm = [];
    const stability = [];

    actionRecords.forEach((item) => {
      posture.push(...item.posture);
      rhythm.push(...item.rhythm);
      stability.push(...item.stability);
    });

    state.postureScore = round(average(posture));
    state.rhythmScore = round(average(rhythm));
    state.stabilityScore = round(average(stability));
    state.overallScore = round(average([
      state.postureScore,
      state.rhythmScore,
      state.stabilityScore,
    ]));
  }

  function updatePhaseState(phases, actionDurationMs, poseMetrics) {
    const runtimeState = actionRuntimeStates[state.currentActionIndex];
    const currentPhase = phases[state.currentPhaseIndex] || phases[0] || { id: 'prepare', name: '动作进行中' };
    const fallbackPhaseIndex = getTimeFallbackPhaseIndex(phases, state.actionElapsedMs, actionDurationMs);
    let nextPhaseIndex = state.currentPhaseIndex;
    let phaseDriveMode = 'time_fallback';
    let phaseCandidateName = currentPhase.name;
    let phaseConfidence = 0;

    if (poseMetrics && poseMetrics.phaseDecision) {
      const candidateIndexRaw = Number(poseMetrics.phaseDecision.phaseIndex);
      const candidateIndex = Number.isFinite(candidateIndexRaw)
        ? Math.max(state.currentPhaseIndex, Math.min(candidateIndexRaw, phases.length - 1))
        : state.currentPhaseIndex;
      const confidenceUnit = normalizeUnitScore(poseMetrics.phaseDecision.phaseConfidence, 0);
      phaseCandidateName = poseMetrics.phaseDecision.phaseName || currentPhase.name;
      phaseConfidence = round(confidenceUnit * 100);
      runtimeState.focusPeak = Math.max(runtimeState.focusPeak, normalizeUnitScore(poseMetrics.focusMetric, 0));

      if (candidateIndex > state.currentPhaseIndex) {
        const sequentialCandidate = Math.min(candidateIndex, state.currentPhaseIndex + 1);
        if (runtimeState.pendingPhaseIndex === sequentialCandidate) {
          runtimeState.stableCount += 1;
        } else {
          runtimeState.pendingPhaseIndex = sequentialCandidate;
          runtimeState.stableCount = 1;
        }

        if (confidenceUnit >= 0.62 && runtimeState.stableCount >= 2) {
          nextPhaseIndex = sequentialCandidate;
          phaseDriveMode = 'landmarks';
          runtimeState.pendingPhaseIndex = null;
          runtimeState.stableCount = 0;
        }
      } else {
        runtimeState.pendingPhaseIndex = null;
        runtimeState.stableCount = 0;
        if (confidenceUnit >= 0.58) {
          phaseDriveMode = 'landmarks';
        }
      }
    }

    if (nextPhaseIndex === state.currentPhaseIndex && fallbackPhaseIndex > state.currentPhaseIndex) {
      nextPhaseIndex = fallbackPhaseIndex;
      phaseDriveMode = 'time_fallback';
      runtimeState.pendingPhaseIndex = null;
      runtimeState.stableCount = 0;
    }

    state.currentPhaseIndex = nextPhaseIndex;
    const activePhase = phases[state.currentPhaseIndex] || currentPhase;
    if (!isPreparePhase(activePhase.id) && !isRecoverPhase(activePhase.id)) {
      runtimeState.mainPhaseReached = true;
    }
    state.phaseCandidateName = phaseCandidateName;
    state.phaseConfidence = phaseConfidence;
    state.phaseDriveMode = phaseDriveMode;
    return activePhase;
  }

  function recordFrameMetrics(actionIndex, phase, poseMetrics) {
    const record = actionRecords[actionIndex];
    if (!record) {
      return;
    }

    record.quality.push(state.qualityScore);
    record.phaseConfidence.push(state.phaseConfidence);
    record.phaseVisits[phase.id || phase.name || 'default'] = true;
    record.phaseDriveModes[state.phaseDriveMode === 'landmarks' ? 'landmarks' : 'time_fallback'] += 1;
    record.lastTip = state.currentTip;

    if (poseMetrics && state.scoreDriver === 'landmarks') {
      record.livePoseFrameCount += 1;
    }
    if (poseMetrics && poseMetrics.actionCompletionScore >= 0.72 && state.phaseDriveMode === 'landmarks') {
      record.completedBy = 'landmarks';
    }
  }

  function shouldCompleteAction(actionDurationMs, phases, poseMetrics) {
    const runtimeState = actionRuntimeStates[state.currentActionIndex];
    if (state.actionElapsedMs >= actionDurationMs * 1.18) {
      return true;
    }
    if (!poseMetrics || state.scoreDriver !== 'landmarks') {
      return state.actionElapsedMs >= actionDurationMs;
    }
    if (!runtimeState.mainPhaseReached) {
      return state.actionElapsedMs >= actionDurationMs;
    }
    if (state.currentPhaseIndex < phases.length - 1) {
      return false;
    }
    return poseMetrics.actionCompletionScore >= 0.72 && state.actionElapsedMs >= actionDurationMs * 0.62;
  }

  function step() {
    const action = getCurrentAction();
    if (!action) {
      return finish('auto');
    }

    syncInputState();

    state.status = 'running';
    state.elapsedMs += tickMs;
    state.actionElapsedMs += tickMs;
    if (state.inputFrameCount > 0) {
      state.frameCount = state.inputFrameCount;
    } else {
      state.frameCount += Math.max(1, round((tickMs / 1000) * Number(template.runtimeFps || 10)));
    }

    const actionDurationMs = getActionDurationMs(action);
    const phases = Array.isArray(action.phases) && action.phases.length ? action.phases : [{ id: 'default', name: '动作进行中' }];
    let phase = phases[state.currentPhaseIndex] || phases[0];
    const hasLivePose = !!latestPose && state.inputMode === 'camera_mediapipe';
    let qualityScore = 0;
    let postureScore = 0;
    let rhythmScore = 0;
    let stabilityScore = 0;
    let poseMetrics = null;
    state.scoreDriver = hasLivePose ? 'landmarks' : 'simulation';

    if (hasLivePose && !diagLandmarkFirstAt) {
      diagLandmarkFirstAt = state.elapsedMs;
      const lmCount = (latestPose && latestPose.landmarks) ? latestPose.landmarks.length : 0;
      console.log('[TrainingEngine] 首次收到真实 landmarks:', lmCount, '个, scoreDriver=landmarks, action=', action.name);
    }
    if (state.elapsedMs - diagLastLogAt >= 5000) {
      diagLastLogAt = state.elapsedMs;
      const lmCount = latestPose && latestPose.landmarks ? latestPose.landmarks.length : 0;
      console.log('[TrainingEngine] diag:', {
        driver: state.scoreDriver,
        lm: lmCount,
        mode: state.inputMode,
        action: action.name,
        phase: phase.name,
        quality: state.qualityScore,
        phaseConf: state.phaseConfidence,
        phaseDrive: state.phaseDriveMode,
        progress: state.progressPercent + '%',
      });
    }

    if (hasLivePose) {
      poseMetrics = evaluatePoseFrame({
        poseResult: latestPose,
        previousPose,
        action,
        phase,
        phases,
        qualityGateMin,
        difficultyProfile: profile,
        actionProgress: actionDurationMs ? state.actionElapsedMs / actionDurationMs : 0,
        actionRuntime: actionRuntimeStates[state.currentActionIndex],
      });
    }

    if (poseMetrics) {
      phase = updatePhaseState(phases, actionDurationMs, poseMetrics);
      qualityScore = poseMetrics.qualityScore;
      postureScore = poseMetrics.postureScore;
      rhythmScore = poseMetrics.rhythmScore;
      stabilityScore = poseMetrics.stabilityScore;
      state.currentTip = poseMetrics.tip || latestPose.tip || buildTip(action.name, phase.name, qualityScore, qualityGateMin);
      state.actionQualitySummary = poseMetrics.qualitySummary || buildActionQualitySummary(action.name, phase.name, state.inputMode);
    } else {
      state.currentPhaseIndex = getTimeFallbackPhaseIndex(phases, state.actionElapsedMs, actionDurationMs);
      phase = phases[state.currentPhaseIndex] || phase;
      state.phaseCandidateName = phase.name;
      state.phaseConfidence = 0;
      state.phaseDriveMode = 'time_fallback';
      state.scoreDriver = 'simulation';
      const waveSeed = state.elapsedMs / 700 + state.currentActionIndex * 0.45;
      qualityScore = clamp(0.74 + Math.sin(waveSeed) * 0.14 - state.currentPhaseIndex * 0.015, 0.48, 0.96);
      postureScore = clamp(round(qualityScore * 100 + profile.postureTolerance * 8), 60, 98);
      rhythmScore = clamp(round((0.7 + Math.cos(waveSeed / 2) * 0.12 + profile.rhythmTolerance * 0.18) * 100), 62, 97);
      stabilityScore = clamp(round((qualityScore * 0.9 + 0.1) * 100), 58, 97);
      state.currentTip = buildTip(action.name, phase.name, qualityScore, qualityGateMin);
      state.actionQualitySummary = buildActionQualitySummary(action.name, phase.name, state.inputMode);
    }

    state.qualityScore = round(qualityScore * 100);
    state.qualityText = getQualityText(qualityScore, qualityGateMin);
    state.progressPercent = totalDurationMs ? clamp(round((state.elapsedMs / totalDurationMs) * 100), 0, 100) : 0;

    actionRecords[state.currentActionIndex].posture.push(postureScore);
    actionRecords[state.currentActionIndex].rhythm.push(rhythmScore);
    actionRecords[state.currentActionIndex].stability.push(stabilityScore);
    recordFrameMetrics(state.currentActionIndex, phase, poseMetrics);
    updateAggregatedScores();
    emitTick();

    if (shouldCompleteAction(actionDurationMs, phases, poseMetrics)) {
      finalizeActionRecord(state.currentActionIndex);
      state.completedActionCount += 1;
      state.currentActionIndex += 1;
      state.currentPhaseIndex = 0;
      state.actionElapsedMs = 0;
      state.phaseConfidence = 0;
      state.phaseCandidateName = '';
      state.phaseDriveMode = 'time_fallback';
      state.actionQualitySummary = '正在切换到下一式动作。';
      if (!getCurrentAction()) {
        finish('auto');
      }
    }
  }

  function buildReport(reason) {
    if (state.currentActionIndex < actions.length && actionRecords[state.currentActionIndex].posture.length) {
      finalizeActionRecord(state.currentActionIndex);
    }

    const validActionReports = actionReports.filter(Boolean);
    const sortedReports = validActionReports.slice().sort((a, b) => a.score - b.score);
    const weakest = sortedReports[0];
    const summaryPrefix = reason === 'manual' ? '本次为手动结束训练' : '已完成整套训练主循环演示';
    const inputSummary = state.poseDetected ? '实时相机姿态输入' : '模拟姿态源';
    const phaseConfidenceValues = [];
    let landmarksDrivenActionCount = 0;

    actionRecords.forEach((item) => {
      phaseConfidenceValues.push(...item.phaseConfidence);
      if (item.livePoseFrameCount > 0 && item.phaseDriveModes.landmarks >= item.phaseDriveModes.time_fallback) {
        landmarksDrivenActionCount += 1;
      }
    });

    const phaseConfidenceAvg = round(average(phaseConfidenceValues));
    const driverSummary = state.poseDetected
      ? (landmarksDrivenActionCount > 0
        ? `其中 ${landmarksDrivenActionCount} 个动作主要由姿态特征驱动阶段推进`
        : '但阶段推进仍主要依赖节奏兜底')
      : '当前报告主要由模拟评分生成';

    return {
      summary: `${summaryPrefix}，当前报告由端侧评分骨架根据${inputSummary}生成；阶段识别平均置信约 ${phaseConfidenceAvg || 0}% ，${driverSummary}。`,
      overallScore: state.overallScore,
      postureScore: state.postureScore,
      rhythmScore: state.rhythmScore,
      stabilityScore: state.stabilityScore,
      durationMs: state.elapsedMs,
      actionReports: validActionReports,
      feedback: [
        state.qualityScore < 70 ? '请保持全身入镜，减少识别抖动。' : '整体节奏较稳定，可继续保持动作与呼吸同步。',
        phaseConfidenceAvg >= 70 ? '阶段识别整体较稳定，可继续保持动作展开与回收连贯。' : '阶段切换仍有提升空间，建议适当放慢节奏并突出关键动作特征。',
        weakest ? `建议优先加强“${weakest.actionName}”的动作舒展与回收连贯性。` : '建议继续完成整套动作以获得更完整报告。',
      ].slice(0, 5),
      nextFocus: weakest ? weakest.actionName : '继续完成整套训练',
    };
  }

  function clear() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  attachInputAdapter();

  async function start() {
    if (timer || isFinished) {
      return buildSnapshot();
    }

    if (inputAdapter && typeof inputAdapter.start === 'function') {
      try {
        await inputAdapter.start();
      } catch (error) {
        console.error('input adapter start failed', error);
      }
      syncInputState();
    }

    state.status = 'running';
    if (state.inputMode === 'camera_mediapipe') {
      state.currentTip = '已接入实时姿态输入，训练将优先使用真实姿态结果刷新评分。';
      state.actionQualitySummary = '已进入真实 landmarks 驱动模式，阶段将优先按姿态特征推进。';
    } else if (state.cameraActive) {
      state.currentTip = '相机帧已接通，但当前无可用 MediaPipe 处理器，训练将降级为模拟评分。';
      state.actionQualitySummary = '当前无可用姿态处理器，阶段推进将由模板节奏兜底。';
    }
    emitTick();
    timer = setInterval(step, tickMs);
    return buildSnapshot();
  }

  function pause() {
    clear();
    if (!isFinished) {
      state.status = 'paused';
      state.currentTip = '训练已暂停，可继续或直接结束训练。';
      emitTick();
    }
    return buildSnapshot();
  }

  function resume() {
    if (isFinished || timer) {
      return buildSnapshot();
    }
    state.status = 'running';
    state.currentTip = '训练继续进行中。';
    emitTick();
    timer = setInterval(step, tickMs);
    return buildSnapshot();
  }

  function finish(reason) {
    if (isFinished) {
      return buildReport(reason === 'manual_finish' ? 'manual' : 'auto');
    }
    isFinished = true;
    clear();
    if (inputAdapter && typeof inputAdapter.stop === 'function') {
      inputAdapter.stop();
    }
    syncInputState();
    state.status = 'finished';
    state.progressPercent = 100;
    const report = buildReport(reason === 'manual_finish' ? 'manual' : 'auto');
    state.currentTip = report.feedback[0] || '训练已结束';
    state.actionQualitySummary = report.summary;
    emitTick();
    if (reason === 'auto' && typeof options.onFinish === 'function') {
      options.onFinish(report);
    }
    return report;
  }

  function dispose() {
    clear();
    if (inputAdapter && typeof inputAdapter.stop === 'function') {
      inputAdapter.stop();
    }
  }

  return {
    start,
    pause,
    resume,
    finish,
    dispose,
    getState: buildSnapshot,
  };
}

module.exports = {
  createTrainingEngine,
};