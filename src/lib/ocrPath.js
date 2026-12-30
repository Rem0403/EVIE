// Where the label reader's engine is served from. The version is in the path because these files are
// cached for good; ocrPath.test.js checks it matches the installed package.
export const OCR_VERSION = '7.0.0';
export const OCR_PATH = `/assets/ocr-${OCR_VERSION}/`;
