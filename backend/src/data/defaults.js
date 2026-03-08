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
    deletionRecords: [],
    operationLogs: [],
  };
}

module.exports = {
  DEFAULT_APP_CONFIG,
  createMemoryDb,
};
