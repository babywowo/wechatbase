const fs = require('fs');
const path = require('path');

async function parseMultipart(req) {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = contentType.match(/boundary=(.*)$/);
  if (!boundaryMatch) {
    throw new Error('INVALID_MULTIPART');
  }

  const boundary = `--${boundaryMatch[1]}`;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  const parts = buffer.toString('binary').split(boundary).filter((part) => part.includes('Content-Disposition'));
  const result = { fields: {}, files: [] };

  parts.forEach((part) => {
    const [rawHeaders, rawBody] = part.split('\r\n\r\n');
    if (!rawHeaders || !rawBody) {
      return;
    }
    const nameMatch = rawHeaders.match(/name="([^"]+)"/);
    const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
    const contentTypeMatch = rawHeaders.match(/Content-Type: ([^\r\n]+)/i);
    const bodyBinary = rawBody.replace(/\r\n--$/, '').replace(/\r\n$/, '');

    if (fileNameMatch && fileNameMatch[1]) {
      result.files.push({
        fieldName: nameMatch ? nameMatch[1] : 'file',
        fileName: fileNameMatch[1],
        contentType: contentTypeMatch ? contentTypeMatch[1] : 'application/octet-stream',
        buffer: Buffer.from(bodyBinary, 'binary'),
      });
    } else if (nameMatch) {
      result.fields[nameMatch[1]] = Buffer.from(bodyBinary, 'binary').toString('utf8');
    }
  });

  return result;
}

function saveUpload(file) {
  const uploadDir = path.resolve(__dirname, '../../uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const fileName = `${Date.now()}_${file.fileName}`;
  const filePath = path.join(uploadDir, fileName);
  fs.writeFileSync(filePath, file.buffer);
  return {
    fileName,
    filePath,
  };
}

module.exports = {
  parseMultipart,
  saveUpload,
};
