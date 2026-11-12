import eslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

export default eslint.config(
  {
    ignores: [
      'dist/**',
      'dist-server/**',
      '.railpack-local/**',
      '.wrangler/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  eslint.configs.recommended,
  {
    files: ['src/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
)
