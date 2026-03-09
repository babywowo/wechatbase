process.env.DATA_DRIVER = process.env.DATA_DRIVER || 'memory';
process.env.WECHAT_LOGIN_MODE = process.env.WECHAT_LOGIN_MODE || 'mock';

const assert = require('assert');
const { server } = require('../src/server');
const store = require('../src/store');

async function main() {
  const loginCode = `smoke_test_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function requestJson(path, options = {}) {
    const response = await fetch(`${baseUrl}${path}`, options);
    const data = await response.json();
    return { response, data };
  }

  try {
    const health = await requestJson('/health');
    assert.equal(health.response.status, 200);
    assert.equal(health.data.code, 0);
    assert.equal(health.data.data.status, 'ok');

    const login = await requestJson('/api/v1/auth/wx-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: loginCode, nickname: 'smoke-user' }),
    });
    assert.equal(login.response.status, 200);
    assert.equal(login.data.code, 0);
    assert.ok(login.data.data.token);

    const token = login.data.data.token;
    const authHeaders = { Authorization: `Bearer ${token}` };

    const me = await requestJson('/api/v1/user/me', { headers: authHeaders });
    assert.equal(me.response.status, 200);
    assert.equal(me.data.data.nickname, 'smoke-user');

    const agreements = await requestJson('/api/v1/agreements/latest?types=privacy,user');
    assert.equal(agreements.response.status, 200);
    assert.equal(agreements.data.data.agreements.length, 2);

    const settings = await requestJson('/api/v1/settings/me', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ soundEnabled: false }),
    });
    assert.equal(settings.response.status, 200);
    assert.equal(settings.data.code, 0);

    const faq = await requestJson('/api/v1/help/faqs');
    assert.equal(faq.response.status, 200);
    assert.ok(faq.data.data.list.length >= 1);

    const permissionBefore = await requestJson('/api/v1/permissions/status', { headers: authHeaders });
    assert.equal(permissionBefore.data.data.camera, 'unknown');

    const report = await requestJson('/api/v1/permissions/report', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissionType: 'camera', status: 'granted', sourcePage: 'smoke-test' }),
    });
    assert.equal(report.response.status, 200);
    assert.equal(report.data.code, 0);

    const permissionAfter = await requestJson('/api/v1/permissions/status', { headers: authHeaders });
    assert.equal(permissionAfter.data.data.camera, 'granted');

    const contact = await requestJson('/api/v1/help/contact');
    assert.equal(contact.response.status, 200);
    assert.ok(contact.data.data.phone);

    const activeProgram = await requestJson('/api/v1/training/programs/active', { headers: authHeaders });
    assert.equal(activeProgram.response.status, 200);
    assert.equal(activeProgram.data.code, 0);
    assert.equal(activeProgram.data.data.id, 'training_program_full_set_v1');

    const templateId = activeProgram.data.data.templateId;
    const template = await requestJson(`/api/v1/training/templates/${templateId}`, { headers: authHeaders });
    assert.equal(template.response.status, 200);
    assert.equal(template.data.code, 0);
    assert.equal(template.data.data.id, templateId);
    assert.equal(template.data.data.actions.length, 8);

    const trainingSession = await requestJson('/api/v1/training/sessions', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        programId: activeProgram.data.data.id,
        templateId,
        mode: 'full_set',
        difficulty: 'beginner',
      }),
    });
    assert.equal(trainingSession.response.status, 200);
    assert.equal(trainingSession.data.code, 0);
    assert.ok(trainingSession.data.data.sessionId);

    const completeTraining = await requestJson(
      `/api/v1/training/sessions/${trainingSession.data.data.sessionId}/complete`,
      {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: 'smoke-test full-set training complete',
          overallScore: 88,
          postureScore: 90,
          rhythmScore: 85,
          stabilityScore: 89,
          durationMs: 605000,
          actionReports: [
            {
              actionId: 'baduanjin_action_1',
              actionName: '双手托天理三焦',
              score: 89,
              feedback: '手臂上托较稳定',
            },
            {
              actionId: 'baduanjin_action_6',
              actionName: '两手攀足固肾腰',
              score: 83,
              feedback: '俯身末段可更舒展',
            },
          ],
          feedback: ['整体节奏稳定', '注意回收动作连贯性'],
          nextFocus: '建议加强两手攀足固肾腰',
        }),
      },
    );
    assert.equal(completeTraining.response.status, 200);
    assert.equal(completeTraining.data.code, 0);
    assert.equal(completeTraining.data.data.success, true);

    const trainingReport = await requestJson(
      `/api/v1/training/sessions/${trainingSession.data.data.sessionId}/report`,
      { headers: authHeaders },
    );
    assert.equal(trainingReport.response.status, 200);
    assert.equal(trainingReport.data.code, 0);
    assert.equal(trainingReport.data.data.overallScore, 88);
    assert.equal(trainingReport.data.data.actionReports.length, 2);

    const formData = new FormData();
    formData.append('bizType', 'avatar');
    formData.append(
      'file',
      new Blob([Buffer.from('fake-image-content')], { type: 'image/png' }),
      'avatar.png',
    );

    const upload = await requestJson('/api/v1/upload/image', {
      method: 'POST',
      headers: authHeaders,
      body: formData,
    });
    assert.equal(upload.response.status, 200);
    assert.equal(upload.data.code, 0);
    assert.equal(upload.data.data.bizType, 'avatar');
    assert.ok(upload.data.data.fileUrl.startsWith('/uploads/'));

    const uploadedFile = await fetch(`${baseUrl}${upload.data.data.fileUrl}`);
    assert.equal(uploadedFile.status, 200);

    const cancel = await requestJson('/api/v1/user/cancel', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmText: '确认注销', reason: 'smoke-test' }),
    });
    assert.equal(cancel.response.status, 200);
    assert.equal(cancel.data.code, 0);
    assert.equal(cancel.data.data.success, true);

    const meAfterCancel = await requestJson('/api/v1/user/me', { headers: authHeaders });
    assert.equal(meAfterCancel.response.status, 401);
    assert.equal(meAfterCancel.data.code, 40101);

    console.log('smoke test passed');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await store.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});