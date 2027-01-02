import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'android-tv/**/*', 'android-4.3/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
