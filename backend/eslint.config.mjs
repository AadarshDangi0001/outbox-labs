import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Simple, readable rules: recommended JS + TypeScript checks and a few style basics.
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'uploads', 'src/generated'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'warn',
      '@typescript-eslint/no-namespace': 'off',
      'no-console': ['warn', { allow: ['error'] }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
    },
  },
)
