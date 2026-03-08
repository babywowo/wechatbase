const { request } = require('../../utils/request');
const { ensureLogin } = require('../../utils/auth');

Page({
  data: {
    permissions: { camera: 'unknown', microphone: 'unknown', album: 'unknown' },
  },
  onShow() {
    if (!ensureLogin()) return;
    request({ url: '/permissions/status' }).then((permissions) => this.setData({ permissions }));
  },
  report(event) {
    const permissionType = event.currentTarget.dataset.type;
    request({
      url: '/permissions/report',
      method: 'POST',
      data: { permissionType, status: 'granted', sourcePage: 'pages/permission/index' },
    }).then(() => this.onShow());
  },
});
