export default [{
  files: ['**/*.js','**/*.mjs'],
  rules: {
    'no-constant-condition':'error','no-debugger':'error','no-eval':'error',
    'no-implied-eval':'error','no-dupe-keys':'error','no-duplicate-imports':'error',
    'no-unused-vars':['error',{args:'after-used',caughtErrors:'none'}],
    'no-unreachable':'error','no-unsafe-finally':'error','no-fallthrough':'error',
    'no-new-func':'error','no-self-assign':'error'
  }
}]
