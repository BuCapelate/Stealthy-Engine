import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const eslintConfig = [
  { ignores: ['.next/**', 'out/**', 'dist/**', 'node_modules/**', '.electron-user-data/**'] },
  ...nextVitals,
  ...nextTypescript,
  {
    files: ['electron/**/*.cjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]

export default eslintConfig
