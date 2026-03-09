const TFJS_PLUGIN_NAME = 'tfjsPlugin';
const DEFAULT_BLAZEPOSE_MODEL_TYPE = 'lite';
const MODEL_TYPES = ['lite', 'full', 'heavy'];
const GSTATIC_CN_BASE_URL = 'https://tfhub.dev/mediapipe/tfjs-model/blazepose_3d';
const TEXT_FILE_EXTS = /\.(txt|json|html|txt|csv)/;

function isMissingMiniProgramModule(error, requestText) {
  const message = error && error.message ? String(error.message) : '';
  return (
    (message.includes('is not defined') && message.includes(requestText))
    || (message.includes('Cannot find module') && message.includes(requestText))
  );
}

function buildMiniProgramNpmDir(packageName) {
  return `miniprogram_npm/${packageName}`;
}

function buildMissingMiniProgramModuleError(packageName, fallbackPath, error) {
  const triedRequests = fallbackPath
    ? `已尝试 require('${packageName}') 与 require('${fallbackPath}')`
    : `已尝试 require('${packageName}')`;

  return new Error(
    `未找到 ${packageName} 小程序运行时模块，${triedRequests}。请在微信开发者工具执行“工具 -> 构建 npm”，并确认生成 ${buildMiniProgramNpmDir(packageName)}。如果该目录不存在，请先确认 ${packageName} 已安装到 miniprogram 后再重新构建。原始错误：${error.message}`,
  );
}

function buildMiniProgramFallbackLoadError(packageName, fallbackPath, error) {
  return new Error(
    `已定位到 ${buildMiniProgramNpmDir(packageName)}，但通过显式回退路径 ${fallbackPath} 加载 ${packageName} 仍失败。这通常说明该包依赖的其他小程序运行时模块也缺失了。请根据原始错误继续检查相关依赖，并在补齐后重新执行“工具 -> 构建 npm”。原始错误：${error.message}`,
  );
}

let miniProgramModuleShims = null;

function getRuntimeGlobal() {
  if (typeof globalThis !== 'undefined') {
    return globalThis;
  }
  if (typeof global !== 'undefined') {
    return global;
  }
  if (typeof self !== 'undefined') {
    return self;
  }
  if (typeof window !== 'undefined') {
    return window;
  }
  return {};
}

function fillPseudoRandomValues(typedArray) {
  for (let i = 0; i < typedArray.length; i += 1) {
    typedArray[i] = Math.floor(Math.random() * 256);
  }
  return typedArray;
}

function ensureWechatCryptoPolyfill() {
  const runtimeGlobal = getRuntimeGlobal();
  const cryptoObject = runtimeGlobal.crypto && typeof runtimeGlobal.crypto === 'object'
    ? runtimeGlobal.crypto
    : {};

  if (typeof cryptoObject.getRandomValues !== 'function') {
    cryptoObject.getRandomValues = (typedArray) => {
      if (!typedArray || typeof typedArray.length !== 'number') {
        throw new TypeError('crypto.getRandomValues 需要传入 TypedArray。');
      }

      if (typeof wx !== 'undefined' && typeof wx.getRandomValues === 'function') {
        return wx.getRandomValues(typedArray);
      }

      return fillPseudoRandomValues(typedArray);
    };
  }

  runtimeGlobal.crypto = cryptoObject;
  if (!runtimeGlobal.msCrypto) {
    runtimeGlobal.msCrypto = cryptoObject;
  }

  return cryptoObject;
}

function getMiniProgramModuleState(packageName) {
  if (!miniProgramModuleShims) {
    miniProgramModuleShims = require('./wechat-tfjs-module-shims');
  }

  if (!miniProgramModuleShims || typeof miniProgramModuleShims.getMiniProgramModuleState !== 'function') {
    return null;
  }

  return miniProgramModuleShims.getMiniProgramModuleState(packageName);
}

function requireMiniProgramModule(packageName) {
  ensureWechatCryptoPolyfill();
  const moduleState = getMiniProgramModuleState(packageName);

  if (moduleState) {
    const fallbackPath = moduleState.fallbackPath;
    const directValue = moduleState.direct && moduleState.direct.value;
    const directError = moduleState.direct && moduleState.direct.error;
    const fallbackValue = moduleState.fallback && moduleState.fallback.value;
    const fallbackError = moduleState.fallback && moduleState.fallback.error;

    if (directValue) {
      return directValue;
    }

    if (fallbackValue) {
      return fallbackValue;
    }

    if (directError && !isMissingMiniProgramModule(directError, packageName)) {
      throw directError;
    }

    if (fallbackError && !isMissingMiniProgramModule(fallbackError, fallbackPath)) {
      throw buildMiniProgramFallbackLoadError(packageName, fallbackPath, fallbackError);
    }

    throw buildMissingMiniProgramModuleError(
      packageName,
      fallbackPath,
      fallbackError || directError || new Error(`未在小程序 shim 中收集到 ${packageName}`),
    );
  }

  try {
    return require(packageName);
  } catch (error) {
    if (!isMissingMiniProgramModule(error, packageName)) {
      throw error;
    }

    throw buildMissingMiniProgramModuleError(packageName, null, error);
  }
}

const TFHUB_DETECTOR_MODEL_URL = 'https://tfhub.dev/mediapipe/tfjs-model/blazepose_3d/detector/1';
const TFHUB_LANDMARK_MODEL_URLS = {
  lite: 'https://tfhub.dev/mediapipe/tfjs-model/blazepose_3d/landmark/lite/2',
  full: 'https://tfhub.dev/mediapipe/tfjs-model/blazepose_3d/landmark/full/2',
  heavy: 'https://tfhub.dev/mediapipe/tfjs-model/blazepose_3d/landmark/heavy/2',
};

function parseWechatResponse(url, res) {
  let header = (res && res.header) || {};
  header = Object.keys(header).reduce((map, key) => {
    map[String(key).toLowerCase()] = header[key];
    return map;
  }, {});

  return {
    ok: ((((res && res.statusCode) || 0) / 200) | 0) === 1,
    status: (res && res.statusCode) || 0,
    statusText: (res && res.statusCode) || 0,
    url,
    clone: () => parseWechatResponse(url, res),
    text: () => Promise.resolve(typeof res.data === 'string' ? res.data : JSON.stringify(res.data)),
    json: () => {
      if (typeof res.data === 'object') {
        return Promise.resolve(res.data);
      }
      try {
        return Promise.resolve(JSON.parse(res.data));
      } catch (error) {
        console.error('wechat fetch parse json failed', error);
        return Promise.resolve({});
      }
    },
    arrayBuffer: () => Promise.resolve(res.data),
    headers: {
      keys: () => Object.keys(header),
      entries: () => Object.keys(header).map((key) => [key, header[key]]),
      get: (name) => header[String(name).toLowerCase()],
      has: (name) => Object.prototype.hasOwnProperty.call(header, String(name).toLowerCase()),
    },
  };
}

function createWechatFetchFunc() {
  return function wechatFetch(url, options) {
    const requestOptions = options || {};
    const dataType = TEXT_FILE_EXTS.test(url) ? 'text' : 'arraybuffer';

    return new Promise((resolve, reject) => {
      wx.request({
        url,
        method: requestOptions.method || 'GET',
        data: requestOptions.body,
        header: requestOptions.headers,
        dataType,
        responseType: dataType,
        success: (resp) => resolve(parseWechatResponse(url, resp)),
        fail: reject,
      });
    });
  };
}

function getAppGlobalData() {
  try {
    const app = typeof getApp === 'function' ? getApp() : null;
    return app && app.globalData ? app.globalData : null;
  } catch (error) {
    return null;
  }
}

function resolveBlazePoseModelType(modelType) {
  return MODEL_TYPES.indexOf(modelType) > -1 ? modelType : DEFAULT_BLAZEPOSE_MODEL_TYPE;
}

function getPoseRuntimeConfig() {
  const globalData = getAppGlobalData();
  return globalData && globalData.poseRuntimeConfig ? globalData.poseRuntimeConfig : {};
}

function buildMirrorModelUrls(modelType) {
  // Mirror now points to TFHub (gstaticcnapps returns 404)
  return buildTfHubModelUrls(modelType);
}

function buildTfHubModelUrls(modelType) {
  return {
    detectorModelUrl: TFHUB_DETECTOR_MODEL_URL,
    landmarkModelUrl: TFHUB_LANDMARK_MODEL_URLS[modelType],
  };
}

function buildBlazePoseDetectorCandidates(options) {
  console.log('[BlazePose] buildBlazePoseDetectorCandidates v2 - TFHub default');
  const runtimeConfig = getPoseRuntimeConfig();
  const blazePoseConfig = runtimeConfig.blazePose || {};
  const modelType = resolveBlazePoseModelType(options && (options.modelType || blazePoseConfig.modelType));
  const enableSmoothing = options && options.enableSmoothing != null
    ? !!options.enableSmoothing
    : blazePoseConfig.enableSmoothing !== false;
  const customDetectorModelUrl = options && options.detectorModelUrl ? options.detectorModelUrl : blazePoseConfig.detectorModelUrl;
  const customLandmarkModelUrl = options && options.landmarkModelUrl ? options.landmarkModelUrl : blazePoseConfig.landmarkModelUrl;
  const preferMirror = options && options.useMirrorModelHost != null
    ? !!options.useMirrorModelHost
    : blazePoseConfig.useMirrorModelHost === true;

  const candidates = [];

  if (customDetectorModelUrl || customLandmarkModelUrl) {
    candidates.push({
      label: 'custom',
      config: {
        runtime: 'tfjs',
        modelType,
        enableSmoothing,
        detectorModelUrl: customDetectorModelUrl || buildTfHubModelUrls(modelType).detectorModelUrl,
        landmarkModelUrl: customLandmarkModelUrl || buildTfHubModelUrls(modelType).landmarkModelUrl,
      },
    });
  } else {
    if (preferMirror) {
      candidates.push({
        label: 'gstaticcnapps_mirror',
        config: {
          runtime: 'tfjs',
          modelType,
          enableSmoothing,
          ...buildMirrorModelUrls(modelType),
        },
      });
    }

    candidates.push({
      label: 'tfhub_default',
      config: {
        runtime: 'tfjs',
        modelType,
        enableSmoothing,
        ...buildTfHubModelUrls(modelType),
      },
    });
  }

  return {
    modelType,
    enableSmoothing,
    candidates,
  };
}

function createOffscreenCanvas() {
  if (typeof wx === 'undefined' || typeof wx.createOffscreenCanvas !== 'function') {
    throw new Error('当前环境不支持 OffscreenCanvas，无法初始化 tfjsPlugin。');
  }

  try {
    return wx.createOffscreenCanvas({ type: 'webgl', width: 1, height: 1 });
  } catch (error) {
    return wx.createOffscreenCanvas();
  }
}

async function configureWechatTfjsRuntime(options) {
  const runtimeOptions = options || {};
  ensureWechatCryptoPolyfill();
  if (typeof requirePlugin !== 'function') {
    throw new Error('当前环境不支持 requirePlugin，无法加载 tfjsPlugin。');
  }

  const plugin = requirePlugin(TFJS_PLUGIN_NAME);
  if (!plugin || typeof plugin.configPlugin !== 'function') {
    throw new Error('tfjsPlugin 未正确配置，请先在 app.json 和小程序后台添加插件。');
  }

  const tf = requireMiniProgramModule('@tensorflow/tfjs-core');
  const webgl = requireMiniProgramModule('@tensorflow/tfjs-backend-webgl');
  requireMiniProgramModule('@tensorflow/tfjs-converter');
  requireMiniProgramModule('@tensorflow/tfjs-backend-cpu');

  const backendName = runtimeOptions.backendName || `wechat-webgl-${Date.now()}`;
  plugin.configPlugin({
    fetchFunc: createWechatFetchFunc(),
    tf,
    webgl,
    canvas: createOffscreenCanvas(),
    backendName,
  });

  let activeBackend = backendName;
  try {
    await tf.setBackend(backendName);
  } catch (error) {
    const currentBackend = typeof tf.getBackend === 'function' ? tf.getBackend() : '';
    if (currentBackend) {
      activeBackend = currentBackend;
    } else {
      try {
        await tf.setBackend('webgl');
        activeBackend = 'webgl';
      } catch (webglError) {
        await tf.setBackend('cpu');
        activeBackend = 'cpu';
      }
    }
  }

  await tf.ready();

  const globalData = getAppGlobalData();
  if (globalData) {
    globalData.tfjsPluginConfigured = true;
    globalData.tfjsPluginBackendName = activeBackend;
  }

  return {
    tf,
    plugin,
    backendName: activeBackend,
    requestedBackendName: backendName,
  };
}

module.exports = {
  buildBlazePoseDetectorCandidates,
  configureWechatTfjsRuntime,
  getPoseRuntimeConfig,
  requireMiniProgramModule,
  resolveBlazePoseModelType,
};