import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'

export default [
  { ignores: ['dist'] },
  { files: ['tests/**', 'public/sw.js'], languageOptions: { globals: { ...globals.node, ...globals.serviceworker } } },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Core ESLint does not see JSX usage, so ignore component-style names.
      'no-unused-vars': ['error', { varsIgnorePattern: '^([A-Z]|motion$)', argsIgnorePattern: '^[A-Z]' }],
    },
  },
  {
    // React Three Fiber mutates Three.js objects imperatively by design.
    files: ['src/three/**'],
    rules: { 'react-hooks/immutability': 'off', 'react-hooks/refs': 'off', 'react-hooks/use-memo': 'off' },
  },
]
