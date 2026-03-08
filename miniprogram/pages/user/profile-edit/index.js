const { request } = require('../../../utils/request');
const { ensureLogin } = require('../../../utils/auth');

Page({
  data: {
    form: { nickname: '', avatarUrl: '', ageRange: '', healthCondition: '', practiceGoal: '' },
  },
  onShow() {
    if (!ensureLogin()) return;
    request({ url: '/user/me' }).then((userInfo) => {
      this.setData({ form: userInfo });
    });
  },
  updateField(event) {
    const { key } = event.currentTarget.dataset;
    this.setData({ [`form.${key}`]: event.detail.value });
  },
  save() {
    request({ url: '/user/me', method: 'PUT', data: this.data.form }).then(() => {
      wx.showToast({ title: '保存成功', icon: 'success' });
    });
  },
});
