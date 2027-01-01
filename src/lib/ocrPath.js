// Where the label reader's files are served from. The engine's version and the model's name are in the path
// because these files are cached for good; ocrPath.test.js checks the version matches the installed package.
export const OCR_VERSION = '1.31.1';
export const OCR_PATH = `/assets/ocr-${OCR_VERSION}-pp-ocrv6-tiny/`;
