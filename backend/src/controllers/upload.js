const store = require('../store');
const { parseMultipart, saveUpload } = require('../utils/multipart');
const { success, fail } = require('../utils/response');

async function uploadImage(req, res) {
  try {
    const data = await parseMultipart(req);
    const file = data.files[0];
    if (!file) {
      return fail(res, 40001, '参数错误：缺少文件');
    }
    if (!file.contentType.startsWith('image/')) {
      return fail(res, 40001, '参数错误：仅支持图片上传');
    }

    const saved = saveUpload(file);
    const record = await store.createUploadRecord({
      userId: req.currentUser.id,
      bizType: data.fields.bizType || 'avatar',
      fileName: saved.fileName,
      fileUrl: `/uploads/${saved.fileName}`,
      fileSize: file.buffer.length,
      mimeType: file.contentType,
    });

    await store.addOperationLog('upload', 'upload_image', req.currentUser.id);
    return success(res, record);
  } catch (error) {
    return fail(res, 50001, '上传失败，请稍后重试', 500);
  }
}

module.exports = {
  uploadImage,
};
