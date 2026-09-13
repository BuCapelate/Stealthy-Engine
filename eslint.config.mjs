import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      'out/**',
      'dist/**',
      'node_modules/**',
      '.electron-user-data/**',
      // Cópia do Monaco e declarações geradas: não é código nosso para revisar.
      'public/monaco/**',
      'public/types/**',
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  {
    // "stealthy" é o nome que o jogo do usuário usa. Dentro do repositório o caminho é
    // @/engine, e ter dois nomes para a mesma coisa esconderia import errado numa busca.
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'stealthy', message: 'Use @/engine.' }] }],
    },
  },
  {
    files: ['examples/**/*.ts', 'public/**/*.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['electron/**/*.cjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]

export default eslintConfig
