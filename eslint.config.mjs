// Shared ESLint v9 flat config for both client (React/Vite) and server (Node/Express)
const commonRules = {
  'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
  'no-undef': 'error',
  'no-var': 'error',
  'prefer-const': 'error',
  eqeqeq: ['error', 'always'],
};

const sharedGlobals = {
  console: 'readonly',
  fetch: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  AbortController: 'readonly',
  AbortSignal: 'readonly',
  structuredClone: 'readonly',
};

const nodeGlobals = {
  ...sharedGlobals,
  process: 'readonly',
  Buffer: 'readonly',
};

const browserGlobals = {
  ...sharedGlobals,
  window: 'readonly',
  document: 'readonly',
  navigator: 'readonly',
  localStorage: 'readonly',
  sessionStorage: 'readonly',
  crypto: 'readonly',
  FormData: 'readonly',
  Blob: 'readonly',
  File: 'readonly',
  FileReader: 'readonly',
  Image: 'readonly',
  ImageData: 'readonly',
  HTMLCanvasElement: 'readonly',
  OffscreenCanvas: 'readonly',
  Worker: 'readonly',
  self: 'readonly',
  requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly',
  ResizeObserver: 'readonly',
  IntersectionObserver: 'readonly',
  CustomEvent: 'readonly',
  Event: 'readonly',
  createImageBitmap: 'readonly',
};

// ESLint alone does not see that <Navbar /> uses the Navbar import, so it reports every component as
// unused. This small local rule marks the variables used as JSX element names (no extra package needed).
const jsxUsesVars = {
  meta: {
    type: 'problem',
    docs: { description: 'Mark variables used as JSX element names as used' },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        let name = node.name;
        if (name.type === 'JSXNamespacedName') return;
        let isMember = false;
        while (name.type === 'JSXMemberExpression') {
          name = name.object;
          isMember = true;
        }
        // <div> is an HTML tag, but <Navbar> and <Ui.Button> point to variables
        if (isMember || /^[A-Z]/.test(name.name)) {
          context.sourceCode.markVariableAsUsed(name.name, node);
        }
      },
    };
  },
};

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/build/**'],
  },
  {
    files: ['server/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: nodeGlobals,
    },
    rules: commonRules,
  },
  {
    files: ['client/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: browserGlobals,
    },
    plugins: {
      local: { rules: { 'jsx-uses-vars': jsxUsesVars } },
    },
    rules: { ...commonRules, 'local/jsx-uses-vars': 'error' },
  },
];
