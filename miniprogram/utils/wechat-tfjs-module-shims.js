let mediapipePosePackage;
let mediapipePosePackageError = null;
try {
  mediapipePosePackage = require('@mediapipe/pose');
} catch (error) {
  mediapipePosePackageError = error;
}

let mediapipePoseFallback;
let mediapipePoseFallbackError = null;
try {
  mediapipePoseFallback = require('../miniprogram_npm/@mediapipe/pose/index');
} catch (error) {
  mediapipePoseFallbackError = error;
}

let poseDetectionPackage;
let poseDetectionPackageError = null;
try {
  poseDetectionPackage = require('@tensorflow-models/pose-detection');
} catch (error) {
  poseDetectionPackageError = error;
}

let poseDetectionFallback;
let poseDetectionFallbackError = null;
try {
  poseDetectionFallback = require('../miniprogram_npm/@tensorflow-models/pose-detection/index');
} catch (error) {
  poseDetectionFallbackError = error;
}

let tfjsBackendCpuPackage;
let tfjsBackendCpuPackageError = null;
try {
  tfjsBackendCpuPackage = require('@tensorflow/tfjs-backend-cpu');
} catch (error) {
  tfjsBackendCpuPackageError = error;
}

let tfjsBackendCpuFallback;
let tfjsBackendCpuFallbackError = null;
try {
  tfjsBackendCpuFallback = require('../miniprogram_npm/@tensorflow/tfjs-backend-cpu/index');
} catch (error) {
  tfjsBackendCpuFallbackError = error;
}

let tfjsBackendWebglPackage;
let tfjsBackendWebglPackageError = null;
try {
  tfjsBackendWebglPackage = require('@tensorflow/tfjs-backend-webgl');
} catch (error) {
  tfjsBackendWebglPackageError = error;
}

let tfjsBackendWebglFallback;
let tfjsBackendWebglFallbackError = null;
try {
  tfjsBackendWebglFallback = require('../miniprogram_npm/@tensorflow/tfjs-backend-webgl/index');
} catch (error) {
  tfjsBackendWebglFallbackError = error;
}

let tfjsConverterPackage;
let tfjsConverterPackageError = null;
try {
  tfjsConverterPackage = require('@tensorflow/tfjs-converter');
} catch (error) {
  tfjsConverterPackageError = error;
}

let tfjsConverterFallback;
let tfjsConverterFallbackError = null;
try {
  tfjsConverterFallback = require('../miniprogram_npm/@tensorflow/tfjs-converter/index');
} catch (error) {
  tfjsConverterFallbackError = error;
}

let tfjsCorePackage;
let tfjsCorePackageError = null;
try {
  tfjsCorePackage = require('@tensorflow/tfjs-core');
} catch (error) {
  tfjsCorePackageError = error;
}

let tfjsCoreFallback;
let tfjsCoreFallbackError = null;
try {
  tfjsCoreFallback = require('../miniprogram_npm/@tensorflow/tfjs-core/index');
} catch (error) {
  tfjsCoreFallbackError = error;
}

const MODULE_STATES = {
  '@mediapipe/pose': {
    fallbackPath: '../miniprogram_npm/@mediapipe/pose/index',
    direct: { value: mediapipePosePackage, error: mediapipePosePackageError },
    fallback: { value: mediapipePoseFallback, error: mediapipePoseFallbackError },
  },
  '@tensorflow-models/pose-detection': {
    fallbackPath: '../miniprogram_npm/@tensorflow-models/pose-detection/index',
    direct: { value: poseDetectionPackage, error: poseDetectionPackageError },
    fallback: { value: poseDetectionFallback, error: poseDetectionFallbackError },
  },
  '@tensorflow/tfjs-backend-cpu': {
    fallbackPath: '../miniprogram_npm/@tensorflow/tfjs-backend-cpu/index',
    direct: { value: tfjsBackendCpuPackage, error: tfjsBackendCpuPackageError },
    fallback: { value: tfjsBackendCpuFallback, error: tfjsBackendCpuFallbackError },
  },
  '@tensorflow/tfjs-backend-webgl': {
    fallbackPath: '../miniprogram_npm/@tensorflow/tfjs-backend-webgl/index',
    direct: { value: tfjsBackendWebglPackage, error: tfjsBackendWebglPackageError },
    fallback: { value: tfjsBackendWebglFallback, error: tfjsBackendWebglFallbackError },
  },
  '@tensorflow/tfjs-converter': {
    fallbackPath: '../miniprogram_npm/@tensorflow/tfjs-converter/index',
    direct: { value: tfjsConverterPackage, error: tfjsConverterPackageError },
    fallback: { value: tfjsConverterFallback, error: tfjsConverterFallbackError },
  },
  '@tensorflow/tfjs-core': {
    fallbackPath: '../miniprogram_npm/@tensorflow/tfjs-core/index',
    direct: { value: tfjsCorePackage, error: tfjsCorePackageError },
    fallback: { value: tfjsCoreFallback, error: tfjsCoreFallbackError },
  },
};

function getMiniProgramModuleState(packageName) {
  return MODULE_STATES[packageName] || null;
}

module.exports = {
  getMiniProgramModuleState,
};