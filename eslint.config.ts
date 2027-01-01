import { fileURLToPath } from "node:url";
import eslintPluginCommentsConfigs from "@eslint-community/eslint-plugin-eslint-comments/configs";
import { fixupConfigRules, fixupPluginRules } from "@eslint/compat";
import eslint from "@eslint/js";
import eslintMarkdown from "@eslint/markdown";
import eslintPluginVitest from "@vitest/eslint-plugin";
import type { Linter } from "eslint";
import eslintConfigPrettier from "eslint-config-prettier";
import eslintPluginCompat from "eslint-plugin-compat";
import eslintPluginImport from "eslint-plugin-import-x";
import eslintPluginJsxA11y from "eslint-plugin-jsx-a11y";
// eslint-disable-next-line import-x/no-namespace
import * as eslintPluginMdx from "eslint-plugin-mdx";
import eslintPluginN from "eslint-plugin-n";
// @ts-expect-error: Missing types
import eslintPluginOnlyError from "eslint-plugin-only-error";
// @ts-expect-error: Missing types
import eslintPluginPromise from "eslint-plugin-promise";
import eslintPluginReact from "eslint-plugin-react";
import eslintPluginReactHooks from "eslint-plugin-react-hooks";
import eslintPluginReactHooksAddon from "eslint-plugin-react-hooks-addons";
import eslintPluginReactRefresh from "eslint-plugin-react-refresh";
import eslintPluginUnicorn from "eslint-plugin-unicorn";
import { defineConfig, globalIgnores, includeIgnoreFile } from "eslint/config";
import globals from "globals";
import typescriptEslint from "typescript-eslint";
import { konstiPlugin } from "./eslint-rules/prose.ts";

const filetypesGlob = "**/*.{ts,tsx}";

// TypeScript and MDX. Markdown is parsed as its own language that the JavaScript and
// TypeScript rules refuse to run on, and plain JavaScript gets an untyped block of its own.
const codeFiles = [filetypesGlob, "**/*.mdx"];

const gitignorePath = fileURLToPath(new URL(".gitignore", import.meta.url));

const reactConfig = (name: string): Linter.Config => {
  const config = eslintPluginReact.configs.flat[name];
  if (!config) {
    // eslint-disable-next-line no-restricted-syntax -- Fail the lint run
    throw new Error(`eslint-plugin-react has no "${name}" config`);
  }
  return config;
};

const restrictedSyntax = [
  {
    selector: "ThrowStatement", // We don't throw errors!
    message: "Return Result<T,Err> instead of throwing errors",
  },
  {
    selector: "CallExpression[callee.name='useDispatch']",
    message: "Please use useAppDispatch()",
  },
  {
    selector: "CallExpression[callee.name='useSelector']",
    message: "Please use useAppSelector()",
  },
  {
    selector:
      "CallExpression:matches([callee.name='expect'], [callee.object.name='expect']) > LogicalExpression[operator='&&']",
    message: "One assertion per expect, or assert the whole object",
  },
  {
    // expect.poll takes a callback, so the condition sits in its body rather than its argument
    selector:
      "CallExpression[callee.object.name='expect'][callee.property.name='poll'] > :function > LogicalExpression[operator='&&']",
    message: "One assertion per expect, or assert the whole object",
  },
  {
    selector:
      "CallExpression[callee.object.name='expect'][callee.property.name='poll'] > :function > BlockStatement > ReturnStatement > LogicalExpression[operator='&&']",
    message: "One assertion per expect, or assert the whole object",
  },
];

const restrictedImportPaths = [
  {
    name: "react",
    importNames: ["default"],
    message: "Please use named imports, e.g. { useEffect }",
  },
];

// date-fns formats in whatever timezone the host is in, which for a program time
// is never what we mean. Confined to the module that applies the event timezone
// and the active locale before formatting.
//
// Every alias has to be named: formatDate IS format (same function object), and
// the rest default to the host timezone and en-US just as readily
const restrictedFormatImport = {
  name: "date-fns",
  importNames: [
    "format",
    "formatDate",
    "lightFormat",
    "formatDistance",
    "formatDistanceStrict",
    "formatDistanceToNow",
    "formatDistanceToNowStrict",
    "formatDuration",
    "formatRelative",
    "intlFormat",
    // Emit an offset from the host timezone rather than the event's
    "formatISO",
    "formatISO9075",
    "formatRFC3339",
    "formatRFC7231",
  ],
  message: "Import from shared/utils/timeFormatter",
};

// The same functions are reachable one per module, which sidesteps a rule that
// only names the "date-fns" specifier
const restrictedFormatImportPattern = {
  group: [
    "date-fns/format",
    "date-fns/format*",
    "date-fns/lightFormat",
    "date-fns/intlFormat",
  ],
  message: "Import from shared/utils/timeFormatter",
};

// The barrel re-exports all 724 locale modules. The server runs unbundled under
// tsx, so pulling it in costs about a second and a few hundred MB of RSS on
// every boot and test worker
const restrictedLocaleBarrelImport = {
  name: "date-fns/locale",
  message: "Import the single locale, e.g. date-fns/locale/fi",
};

const timeFormattingModules = ["shared/utils/timeFormatter.ts"];

// The client never formats a time with the language the formatters hold in
// module state: React cannot see it, so a memoized weekday would keep rendering
// in the language it was first formatted in. The hook binds them to the active
// language instead
const restrictedFormatterImport = {
  name: "shared/utils/timeFormatter",
  message: "Use the useTimeFormatters hook, which binds the active language",
};

// The hook itself, and the one client module that formats outside a component
// and so takes the language as a parameter
const languageBindingModules = [
  "client/src/utils/useTimeFormatters.ts",
  "client/src/views/program-item/programItemUtils.ts",
];

// What every code file gets, plain JavaScript included, since none of it needs type information
const untypedPlugins = {
  konsti: konstiPlugin,
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  onlyError: eslintPluginOnlyError,
};

const linterOptions: Linter.LinterOptions = {
  reportUnusedInlineConfigs: "error",
  reportUnusedDisableDirectives: "error",
};

const untypedRules: Linter.RulesRecord = {
  // eslint
  "no-param-reassign": "error",
  "no-console": "error",
  "object-shorthand": "error",
  "no-restricted-syntax": ["error", ...restrictedSyntax],
  "no-else-return": "error",
  curly: "error",
  "no-implicit-coercion": ["error", { boolean: false }],

  // eslint-rules
  "konsti/prose": "error",

  // eslint-plugin-unicorn
  "unicorn/prefer-top-level-await": "off", // Don't enforce top-level await style
  "unicorn/no-top-level-side-effects": "off", // Express route registration, Mongoose schema setup and i18next init are top-level side effects by design
  "unicorn/numeric-separators-style": "off", // Don't want this
  "unicorn/no-lonely-if": "off", // Don't want this
  "unicorn/no-declarations-before-early-exit": "off", // Don't want this - makes grouping similar kinds of things harder
  "unicorn/prefer-ternary": "off", // Prefer early returns - it also flags guard clauses that return one of two values
};

export default defineConfig([
  {
    files: codeFiles,
    extends: [
      eslint.configs.recommended,
      typescriptEslint.configs.strictTypeChecked,
      typescriptEslint.configs.stylisticTypeChecked,
      eslintPluginCommentsConfigs.recommended,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      eslintPluginPromise.configs["flat/recommended"],
      eslintPluginImport.flatConfigs.recommended,
      eslintPluginImport.flatConfigs.typescript,
      eslintPluginUnicorn.configs.unopinionated,
    ],
  },

  // Plain JavaScript sits outside every tsconfig, so it takes only the rules that need no types
  {
    files: ["**/*.{js,cjs,mjs}"],
    extends: [
      eslint.configs.recommended,
      eslintPluginUnicorn.configs.unopinionated,
    ],
    plugins: untypedPlugins,
    languageOptions: { globals: globals.node },
    linterOptions,
    rules: untypedRules,
  },

  includeIgnoreFile(gitignorePath),

  globalIgnores([
    "**/.*", // Ignore dotfiles
    "!.claude", // un-prune .claude so the project hooks can be linted
    "!.claude/hooks/**",
    "!.github",
    "!.github/**",
    "**/coverage/**",
    "**/front/**",
    "**/build/**",
  ]),

  // ** Default **
  {
    files: [filetypesGlob],

    languageOptions: {
      parserOptions: {
        projectService: {
          defaultProject: "./tsconfig.json",
        },
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.node,
      },
    },
  },

  {
    files: codeFiles,

    plugins: {
      vitest: eslintPluginVitest,
      ...untypedPlugins,
    },

    settings: {
      "import-x/resolver": {
        typescript: true,
      },
      // Regex for packages that should be treated as internal
      "import-x/internal-regex": "shared",
      "import-x/parsers": {
        "eslint-mdx": [".mdx"],
      },
    },

    linterOptions,

    rules: {
      ...eslintPluginVitest.configs.recommended.rules,

      ...untypedRules,

      // eslint-plugin-import-x
      "import-x/no-namespace": [
        "error",
        {
          ignore: [
            "padgAssignment", // Needs wildcard import for vi.spyOn()
            "randomAssignment", // Needs wildcard import for vi.spyOn()
            "signupTimes", // Needs wildcard import for vi.spyOn()
          ],
        },
      ], // Don't want to use namespace imports
      "import-x/no-unresolved": ["error", { ignore: [".gif$", ".svg$"] }],

      "import-x/namespace": "off", // Don't want to use namespace imports
      "import-x/no-named-as-default": "off", // Doesn't work with styled-components
      "import-x/no-named-as-default-member": "off", // Doesn't work with i18next.use()
      "import-x/default": "off", // Doesn't work with prettier default import

      // @vitest/eslint-plugin
      "vitest/expect-expect": [
        "error",
        { assertFunctionNames: ["expect", "assertSignupTime"] },
      ],

      // @typescript-eslint
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/explicit-function-return-type": [
        "error",
        { allowExpressions: true },
      ],
      "@typescript-eslint/require-array-sort-compare": [
        "error",
        { ignoreStringArrays: true },
      ],
      "@typescript-eslint/no-shadow": "error",
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "interface",
          format: ["PascalCase"],
        },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          vars: "all",
          args: "all",
          argsIgnorePattern: "^_",
          // A useState pair whose setter is never called still has to be
          // destructured as a pair, or react/hook-use-state rejects the lone
          // value. That rule also fixes the setter's name to setValue, so an
          // underscore prefix is not available here and the setter form is
          // ignored as well
          destructuredArrayIgnorePattern: "^_|^set[A-Z]",
        },
      ],
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            ...restrictedImportPaths,
            restrictedFormatImport,
            restrictedLocaleBarrelImport,
          ],
          patterns: [
            restrictedFormatImportPattern,
            {
              group: ["../*"],
              message: "Relative import (../) not allowed, use absolute import",
            },
          ],
        },
      ],
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],
      "@typescript-eslint/no-unused-expressions": [
        "error",
        { allowTernary: true },
      ],
    },
  },

  // ** Client **
  {
    files: [`client/${filetypesGlob}`],

    extends: [
      // 'recommended' configuration is not recommended anymore, use 'all' and disable some rules
      ...fixupConfigRules([reactConfig("all")]),
      // Disable some rules conflicting with new JSX transform from React 17
      ...fixupConfigRules([reactConfig("jsx-runtime")]),
      eslintPluginReactHooksAddon.configs.recommended,
      ...fixupConfigRules(eslintPluginJsxA11y.flatConfigs.recommended),
      eslintPluginCompat.configs["flat/recommended"],
      // The 'vite' variant allows constant exports alongside components, which
      // @vitejs/plugin-react handles without falling back to a full reload
      eslintPluginReactRefresh.configs.vite,
    ],

    plugins: {
      react: fixupPluginRules(eslintPluginReact),
      // The whole plugin does not type-check as one: its nested configs.flat
      // fits no Plugin config shape, and a plugins entry needs only these two
      "react-hooks": {
        meta: eslintPluginReactHooks.meta,
        rules: eslintPluginReactHooks.rules,
      },
    },

    settings: {
      react: {
        version: "detect",
      },
    },

    rules: {
      // eslint-plugin-react
      "react/forbid-elements": [
        "error",
        { forbid: [{ element: "button", message: "use <Button> instead" }] },
      ],
      "react/function-component-definition": "off",
      "react/jsx-filename-extension": "off",
      "react/jsx-no-leaked-render": "off",
      "react/jsx-no-bind": "off",
      "react/jsx-sort-props": "off",
      "react/jsx-max-depth": "off",
      "react/jsx-curly-brace-presence": "off",
      "react/jsx-props-no-spreading": "off",
      "react/jsx-no-literals": "off",
      "react/prefer-read-only-props": "off",
      "react/jsx-boolean-value": "off",
      "react/require-default-props": "off",
      "react/no-unused-prop-types": "off",
      "react/destructuring-assignment": "off",
      "react/forbid-component-props": "off",

      // eslint-plugin-react-hooks
      ...eslintPluginReactHooks.configs.recommended.rules,

      // @eslint-community/eslint-plugin-eslint-comments
      // Suppressing either of these makes the React Compiler quietly decline
      // to optimize the whole surrounding component, with nothing in the build
      // output saying so. A component that genuinely can't be compiled should
      // say it out loud with a "use no memo" directive instead
      "@eslint-community/eslint-comments/no-restricted-disable": [
        "error",
        "react-hooks/exhaustive-deps",
        "react-hooks/rules-of-hooks",
      ],

      // @typescript-eslint
      "@typescript-eslint/no-misused-promises": [
        "error",
        {
          checksVoidReturn: {
            attributes: false, // https://github.com/typescript-eslint/typescript-eslint/pull/4623
          },
        },
      ],
      "@typescript-eslint/no-confusing-void-expression": [
        "error",
        {
          ignoreArrowShorthand: true,
        },
      ],
    },
  },

  // ** Code that runs in the browser **
  {
    // shared/ is bundled into the client too
    files: [`client/${filetypesGlob}`, `shared/${filetypesGlob}`],

    rules: {
      // eslint-plugin-unicorn
      "unicorn/no-array-sort": "off", // Wait till toSorted is more widely supported
      "unicorn/prefer-promise-with-resolvers": "off", // Wait till Promise.withResolvers is more widely supported
      "unicorn/prefer-iterator-helpers": "off", // Wait till iterator helpers are more widely supported
    },
  },

  // ** Server **
  {
    files: [`server/${filetypesGlob}`],

    extends: [eslintPluginN.configs["flat/recommended"]],

    rules: {
      // eslint-plugin-n
      "n/no-missing-import": "off", // Handled by tsc
      "n/no-unpublished-import": "off", // Slow and handled by tsc
      "n/no-extraneous-import": "off", // Doesn't work with Yarn workspace dependencies
      "n/no-process-exit": "off", // eslint-plugin-unicorn has extended version

      // @typescript-eslint
      "@typescript-eslint/no-unnecessary-type-arguments": "off", // Doesn't work with API types <Response,Request>
      "@typescript-eslint/no-unsafe-class-instance-assignment": "off", // Mongoose and winston types declare classes for plain option objects and dates
    },
  },

  // ** Environment variables go through the validated env schema **
  {
    files: [`server/${filetypesGlob}`, `shared/${filetypesGlob}`],
    ignores: [
      "server/src/config/serverEnv.ts",
      // Tooling variables that are not server config
      "server/src/utils/applyPortOffset.ts",
      "server/src/test/globalSetup.ts",
      "server/src/test/scripts/simulate-lottery/simulateLottery.ts",
    ],

    plugins: { n: eslintPluginN },

    rules: {
      "n/no-process-env": "error",
    },
  },

  // ** Client modules that render **
  {
    files: ["client/**/*.{ts,tsx}"],
    ignores: languageBindingModules,

    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            ...restrictedImportPaths,
            restrictedFormatImport,
            restrictedLocaleBarrelImport,
            restrictedFormatterImport,
          ],
          patterns: [
            restrictedFormatImportPattern,
            {
              group: ["../*"],
              message: "Relative import (../) not allowed, use absolute import",
            },
          ],
        },
      ],
    },
  },

  // ** Time formatting modules (shared/utils) **
  {
    files: timeFormattingModules,

    rules: {
      // Without the date-fns formatting restriction these modules exist to
      // encapsulate. Scoping it here rather than disabling the rule inline keeps
      // the other restrictions in force in the files
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: restrictedImportPaths,
          patterns: [
            {
              group: ["../*"],
              message: "Relative import (../) not allowed, use absolute import",
            },
          ],
        },
      ],
    },
  },

  // ** Tests **
  {
    files: ["**/*.{test,spec}.{ts,tsx}"],

    rules: {
      // A missing array element fails the test by itself, so a guard would add nothing
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },

  // ** Lottery algorithms **
  {
    files: [
      "server/src/features/assignment/eventassigner-*/**/*.ts",
      "server/src/features/assignment/padg/utils/calculateHappiness.ts",
      "server/src/features/assignment/utils/getGroupCreators.ts",
    ],

    rules: {
      // Asserting leaves the algorithms running exactly as written, where a guard would change them
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },

  // ** Hooks (.claude/hooks) **
  {
    files: [".claude/hooks/**/*.ts"],

    rules: {
      // Node CLI scripts: they signal via exit codes and parse untyped JSON from stdin
      "unicorn/no-process-exit": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/prefer-nullish-coalescing": "off",
      // The hooks are about the agent instruction files, so they name them
      "konsti/prose": ["error", { allowClaudeMdReferences: true }],
    },
  },

  // ** Root scripts (scripts/) **
  {
    files: ["scripts/**/*.ts"],

    rules: {
      // Node CLI scripts: progress and report output goes to the console
      "no-console": "off",
    },
  },

  // ** BrowserStack real-device checks (browserstack/) **
  {
    files: ["browserstack/**/*.ts"],

    rules: {
      // Node CLI scripts: progress and report output goes to the console, and
      // a failed step ends the run by throwing
      "no-console": "off",
      "no-restricted-syntax": [
        "error",
        ...restrictedSyntax.filter(
          (rule) => rule.selector !== "ThrowStatement",
        ),
      ],
      // Node run directly resolves no path aliases, so these scripts import
      // the shared port offset helper relatively
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            ...restrictedImportPaths,
            restrictedFormatImport,
            restrictedLocaleBarrelImport,
          ],
          patterns: [restrictedFormatImportPattern],
        },
      ],
      // The in-page witness code runs in the phone's browser, where the
      // global is the window and holding state on it across page lifecycle
      // events is the point
      "unicorn/prefer-global-this": "off",
      "unicorn/no-global-object-property-assignment": "off",
      // The real-device tests conclude each scenario through one helper that
      // holds the assertion
      "vitest/expect-expect": [
        "error",
        { assertFunctionNames: ["expect", "conclude", "inSession"] },
      ],
    },
  },

  // ** MDX support **
  {
    ...eslintPluginMdx.flat,

    // Must come after the spread: eslintPluginMdx.flat sets files to **/*.{md,mdx},
    // which would otherwise lint every plain .md file in the repo too
    files: ["**/*.mdx"],

    extends: [
      ...fixupConfigRules([reactConfig("all")]),
      ...fixupConfigRules([reactConfig("jsx-runtime")]),
      typescriptEslint.configs.disableTypeChecked,
    ],

    settings: {
      react: {
        version: "detect",
      },
    },

    rules: {
      // eslint
      "no-undef": "off",

      // eslint-plugin-import-x
      // Markdown is outside tsc's reach, so an export that moved to another
      // module would otherwise surface only when the bundler fails - the old
      // module usually still resolves, so no-unresolved (already on for every
      // file) does not see it
      "import-x/named": "error",

      // eslint-plugin-react
      "react/jsx-filename-extension": "off",
      "react/jsx-no-literals": "off",
      "react/jsx-max-depth": "off",
      "react/jsx-curly-brace-presence": "off",
      "react/no-unescaped-entities": "off",
      "react/self-closing-comp": "off",
    },
  },

  // ** Markdown **
  {
    files: ["**/*.md"],
    // Agent instruction files keep their established em dash style
    ignores: ["**/CLAUDE.md", ".claude/skills/**"],
    plugins: { markdown: eslintMarkdown, konsti: konstiPlugin },
    language: "markdown/gfm",
    languageOptions: { frontmatter: "yaml" },
    rules: {
      "konsti/markdown-prose": "error",
    },
  },

  // ** eslint-config-prettier **
  eslintConfigPrettier,
]);
