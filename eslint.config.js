import tseslint from 'typescript-eslint';

export default tseslint.config({
  files: ['**/*.ts'],
  extends: [
    ...tseslint.configs.recommended,
  ],
  rules: {
    'no-unused-vars': 'warn',
    'prefer-const': 'error',
    'no-console': 'off',
  },
});
