const DEFAULT_AGREEMENTS = [
  {
    id: 'agreement_privacy_1',
    type: 'privacy',
    version: '1.0.0',
    title: '隐私政策',
    content: '这里是隐私政策示例内容。',
    effectiveAt: '2026-03-08T00:00:00.000Z',
    mustAccept: true,
    status: 'published',
  },
  {
    id: 'agreement_user_1',
    type: 'user',
    version: '1.0.0',
    title: '用户协议',
    content: '这里是用户协议示例内容。',
    effectiveAt: '2026-03-08T00:00:00.000Z',
    mustAccept: true,
    status: 'published',
  },
];

const DEFAULT_FAQ_CATEGORIES = [
  { id: 'faq_cat_1', name: '账号问题', sort: 1, status: 'enabled' },
  { id: 'faq_cat_2', name: '权限问题', sort: 2, status: 'enabled' },
];

const DEFAULT_FAQ_ITEMS = [
  {
    id: 'faq_1',
    categoryId: 'faq_cat_1',
    question: '如何登录？',
    answer: '在登录页勾选协议后点击微信一键登录即可。',
    sort: 1,
    status: 'enabled',
  },
  {
    id: 'faq_2',
    categoryId: 'faq_cat_2',
    question: '为什么需要摄像头权限？',
    answer: '后续拍摄与动作识别功能需要摄像头权限。',
    sort: 1,
    status: 'enabled',
  },
];

const DEFAULT_APP_CONFIG = {
  appName: 'AI八段锦',
  appVersion: '0.2.0',
  aboutText: 'AI八段锦智能教学小程序基础功能演示版。',
  contactPhone: '400-000-0000',
  contactEmail: 'support@example.com',
  officialAccount: 'AI八段锦服务号',
  serviceTime: '工作日 09:00-18:00',
  privacyVersion: '1.0.0',
  userAgreementVersion: '1.0.0',
  featureFlags: {
    feedbackEnabled: false,
    internalMessageEnabled: false,
  },
};

const DEFAULT_TRAINING_PROGRAMS = [
  {
    id: 'training_program_full_set_v1',
    code: 'baduanjin_full_set_v1',
    name: '八段锦整套训练',
    status: 'active',
    intro: '固定标准教程版，当前先打通模板、会话、报告链路。',
    templateId: 'training_template_full_set_v1',
    templateVersion: '1.0.0',
    estimatedDurationSec: 720,
    actionCount: 8,
    difficulty: 'beginner',
    guidance: ['手机横向固定', '保持正面全身入镜', '跟随标准节奏完整完成 8 式'],
  },
];

const DEFAULT_TRAINING_TEMPLATES = [
  {
    id: 'training_template_full_set_v1',
    programId: 'training_program_full_set_v1',
    name: '八段锦整套训练标准模板',
    version: '1.0.0',
    status: 'active',
    tutorialVideoUrl: '',
    samplingFps: 15,
    runtimeFps: 10,
    scoreRefreshIntervalMs: 500,
    scoringConfig: {
      qualityGateMin: 0.6,
      timingToleranceMs: 1200,
      feedbackStrategy: 'single_tip',
    },
    difficultyProfiles: [
      { level: 'beginner', postureTolerance: 0.72, rhythmTolerance: 0.7 },
      { level: 'standard', postureTolerance: 0.82, rhythmTolerance: 0.8 },
    ],
    actions: [
      { id: 'baduanjin_action_1', name: '双手托天理三焦', expectedDurationSec: 90, keyJoints: ['left_wrist', 'right_wrist', 'left_shoulder', 'right_shoulder'], phases: [{ id: 'prepare', name: '起势' }, { id: 'lift', name: '上托' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_2', name: '左右开弓似射雕', expectedDurationSec: 90, keyJoints: ['left_elbow', 'right_elbow', 'left_wrist', 'right_wrist'], phases: [{ id: 'prepare', name: '起势' }, { id: 'open', name: '开弓' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_3', name: '调理脾胃须单举', expectedDurationSec: 90, keyJoints: ['left_wrist', 'right_wrist', 'left_hip', 'right_hip'], phases: [{ id: 'prepare', name: '起势' }, { id: 'raise', name: '上举' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_4', name: '五劳七伤往后瞧', expectedDurationSec: 90, keyJoints: ['nose', 'left_shoulder', 'right_shoulder', 'left_hip', 'right_hip'], phases: [{ id: 'prepare', name: '起势' }, { id: 'turn', name: '转体' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_5', name: '摇头摆尾去心火', expectedDurationSec: 90, keyJoints: ['nose', 'left_hip', 'right_hip', 'left_knee', 'right_knee'], phases: [{ id: 'prepare', name: '起势' }, { id: 'swing', name: '摆动' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_6', name: '两手攀足固肾腰', expectedDurationSec: 90, keyJoints: ['left_wrist', 'right_wrist', 'left_hip', 'right_hip'], phases: [{ id: 'prepare', name: '起势' }, { id: 'bend', name: '俯身' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_7', name: '攒拳怒目增气力', expectedDurationSec: 90, keyJoints: ['left_wrist', 'right_wrist', 'left_elbow', 'right_elbow'], phases: [{ id: 'prepare', name: '起势' }, { id: 'punch', name: '出拳' }, { id: 'recover', name: '回收' }] },
      { id: 'baduanjin_action_8', name: '背后七颠百病消', expectedDurationSec: 90, keyJoints: ['left_ankle', 'right_ankle', 'left_knee', 'right_knee'], phases: [{ id: 'prepare', name: '起势' }, { id: 'rise', name: '提踵' }, { id: 'recover', name: '回收' }] },
    ],
  },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createMemoryDb() {
  return {
    users: [],
    sessions: [],
    profiles: [],
    settings: [],
    agreements: clone(DEFAULT_AGREEMENTS),
    agreementAccepts: [],
    permissions: [],
    faqCategories: clone(DEFAULT_FAQ_CATEGORIES),
    faqItems: clone(DEFAULT_FAQ_ITEMS),
    appConfig: clone(DEFAULT_APP_CONFIG),
    uploads: [],
    trainingPrograms: clone(DEFAULT_TRAINING_PROGRAMS),
    trainingTemplates: clone(DEFAULT_TRAINING_TEMPLATES),
    trainingSessions: [],
    deletionRecords: [],
    operationLogs: [],
  };
}

module.exports = {
  DEFAULT_APP_CONFIG,
  createMemoryDb,
};
