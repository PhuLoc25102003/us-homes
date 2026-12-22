export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // docs/06-conventions.md: tiêu đề tối đa 72 ký tự. Thân commit được dài tuỳ ý.
    'header-max-length': [2, 'always', 72],
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
  },
};
