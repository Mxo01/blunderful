import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

const USER_AGENT = "blunderful/0.1 (+https://github.com/Mxo01/blunderful)";

/**
 * chess.com answers 403 to browser user agents, and a 403 carries no CORS
 * headers, so the browser sees it as a CORS failure. Every request therefore
 * goes through a proxy that identifies itself. Locally that is this proxy; in
 * production it is the Worker in worker/.
 */
const chessComProxy = {
	"/chesscom": {
		target: "https://api.chess.com/pub",
		changeOrigin: true,
		rewrite: (path: string) => path.replace(/^\/chesscom/, ""),
		headers: { "User-Agent": USER_AGENT }
	}
};

export default defineConfig({
	staged: {
		"*": "vp check --fix"
	},
	lint: {
		plugins: ["oxc", "typescript", "unicorn", "vitest"],
		categories: {
			correctness: "warn"
		},
		env: {
			builtin: true
		},
		ignorePatterns: ["dist", "node_modules", "coverage"],
		rules: {
			"vite-plus/prefer-vite-plus-imports": "error"
		},
		overrides: [
			{
				files: ["src/components/ui/**"],
				rules: { "react/only-export-components": "off" }
			},
			{
				files: ["**/*.{ts,tsx}"],
				rules: {
					"constructor-super": "off",
					"for-direction": "error",
					"getter-return": "off",
					"no-async-promise-executor": "error",
					"no-case-declarations": "error",
					"no-class-assign": "off",
					"no-compare-neg-zero": "error",
					"no-cond-assign": "error",
					"no-const-assign": "off",
					"no-constant-binary-expression": "error",
					"no-constant-condition": "error",
					"no-control-regex": "error",
					"no-debugger": "error",
					"no-delete-var": "error",
					"no-dupe-class-members": "off",
					"no-dupe-else-if": "error",
					"no-dupe-keys": "off",
					"no-duplicate-case": "error",
					"no-empty": "error",
					"no-empty-character-class": "error",
					"no-empty-pattern": "error",
					"no-empty-static-block": "error",
					"no-ex-assign": "error",
					"no-extra-boolean-cast": "error",
					"no-fallthrough": "error",
					"no-func-assign": "off",
					"no-global-assign": "error",
					"no-import-assign": "off",
					"no-invalid-regexp": "error",
					"no-irregular-whitespace": "error",
					"no-loss-of-precision": "error",
					"no-misleading-character-class": "error",
					"no-new-native-nonconstructor": "off",
					"no-nonoctal-decimal-escape": "error",
					"no-obj-calls": "off",
					"no-prototype-builtins": "error",
					"no-redeclare": "off",
					"no-regex-spaces": "error",
					"no-self-assign": "error",
					"no-setter-return": "off",
					"no-shadow-restricted-names": "error",
					"no-sparse-arrays": "error",
					"no-this-before-super": "off",
					"no-undef": "off",
					"no-unexpected-multiline": "error",
					"no-unreachable": "off",
					"no-unsafe-finally": "error",
					"no-unsafe-negation": "off",
					"no-unsafe-optional-chaining": "error",
					"no-unused-labels": "error",
					"no-unused-private-class-members": "error",
					"no-unused-vars": "error",
					"no-useless-backreference": "error",
					"no-useless-catch": "error",
					"no-useless-escape": "error",
					"no-with": "off",
					"require-yield": "error",
					"use-isnan": "error",
					"valid-typeof": "error",
					"no-var": "error",
					"prefer-const": "error",
					"prefer-rest-params": "error",
					"prefer-spread": "error",
					"no-array-constructor": "error",
					"no-unused-expressions": "error",
					"typescript/ban-ts-comment": "error",
					"typescript/no-duplicate-enum-values": "error",
					"typescript/no-empty-object-type": "error",
					"typescript/no-explicit-any": "error",
					"typescript/no-extra-non-null-assertion": "error",
					"typescript/no-misused-new": "error",
					"typescript/no-namespace": "error",
					"typescript/no-non-null-asserted-optional-chain": "error",
					"typescript/no-require-imports": "error",
					"typescript/no-this-alias": "error",
					"typescript/no-unnecessary-type-constraint": "error",
					"typescript/no-unsafe-declaration-merging": "error",
					"typescript/no-unsafe-function-type": "error",
					"typescript/no-wrapper-object-types": "error",
					"typescript/prefer-as-const": "error",
					"typescript/prefer-namespace-keyword": "error",
					"typescript/triple-slash-reference": "error",
					"jsx-a11y/alt-text": "error",
					"jsx-a11y/anchor-ambiguous-text": "off",
					"jsx-a11y/anchor-has-content": "error",
					"jsx-a11y/anchor-is-valid": "error",
					"jsx-a11y/aria-activedescendant-has-tabindex": "error",
					"jsx-a11y/aria-props": "error",
					"jsx-a11y/aria-proptypes": "error",
					"jsx-a11y/aria-role": "error",
					"jsx-a11y/aria-unsupported-elements": "error",
					"jsx-a11y/autocomplete-valid": "error",
					"jsx-a11y/click-events-have-key-events": "error",
					"jsx-a11y/control-has-associated-label": "off",
					"jsx-a11y/heading-has-content": "error",
					"jsx-a11y/html-has-lang": "error",
					"jsx-a11y/iframe-has-title": "error",
					"jsx-a11y/img-redundant-alt": "error",
					"jsx-a11y/interactive-supports-focus": [
						"error",
						{
							tabbable: [
								"button",
								"checkbox",
								"link",
								"searchbox",
								"spinbutton",
								"switch",
								"textbox"
							]
						}
					],
					"jsx-a11y/label-has-associated-control": "error",
					"jsx-a11y/media-has-caption": "error",
					"jsx-a11y/mouse-events-have-key-events": "error",
					"jsx-a11y/no-access-key": "error",
					"jsx-a11y/no-autofocus": "error",
					"jsx-a11y/no-distracting-elements": "error",
					"jsx-a11y/no-interactive-element-to-noninteractive-role": [
						"error",
						{
							tr: ["none", "presentation"],
							canvas: ["img"]
						}
					],
					"jsx-a11y/no-noninteractive-element-interactions": [
						"error",
						{
							handlers: [
								"onClick",
								"onError",
								"onLoad",
								"onMouseDown",
								"onMouseUp",
								"onKeyPress",
								"onKeyDown",
								"onKeyUp"
							],
							alert: ["onKeyUp", "onKeyDown", "onKeyPress"],
							body: ["onError", "onLoad"],
							dialog: ["onKeyUp", "onKeyDown", "onKeyPress"],
							iframe: ["onError", "onLoad"],
							img: ["onError", "onLoad"]
						}
					],
					"jsx-a11y/no-noninteractive-element-to-interactive-role": [
						"error",
						{
							ul: ["listbox", "menu", "menubar", "radiogroup", "tablist", "tree", "treegrid"],
							ol: ["listbox", "menu", "menubar", "radiogroup", "tablist", "tree", "treegrid"],
							li: [
								"menuitem",
								"menuitemradio",
								"menuitemcheckbox",
								"option",
								"row",
								"tab",
								"treeitem"
							],
							table: ["grid"],
							td: ["gridcell"],
							fieldset: ["radiogroup", "presentation"]
						}
					],
					"jsx-a11y/no-noninteractive-tabindex": [
						"error",
						{
							tags: [],
							roles: ["tabpanel"],
							allowExpressionValues: true
						}
					],
					"jsx-a11y/no-redundant-roles": "error",
					"jsx-a11y/no-static-element-interactions": [
						"error",
						{
							allowExpressionValues: true,
							handlers: [
								"onClick",
								"onMouseDown",
								"onMouseUp",
								"onKeyPress",
								"onKeyDown",
								"onKeyUp"
							]
						}
					],
					"jsx-a11y/role-has-required-aria-props": "error",
					"jsx-a11y/role-supports-aria-props": "error",
					"jsx-a11y/scope": "error",
					"jsx-a11y/tabindex-no-positive": "error",
					"react/rules-of-hooks": "error",
					"react/exhaustive-deps": "warn",
					"react/static-components": "error",
					"react/use-memo": "error",
					"react/preserve-manual-memoization": "error",
					"react/incompatible-library": "warn",
					"react/immutability": "error",
					"react/globals": "error",
					"react/refs": "error",
					"react/set-state-in-effect": "error",
					"react/error-boundaries": "error",
					"react/purity": "error",
					"react/set-state-in-render": "error",
					"react/unsupported-syntax": "warn",
					"react/only-export-components": "off"
				},
				plugins: ["react", "jsx-a11y"],
				env: {
					es2022: true,
					browser: true
				}
			}
		],
		options: {
			typeAware: true,
			typeCheck: true
		},
		jsPlugins: [
			{
				name: "vite-plus",
				specifier: "vite-plus/oxlint-plugin"
			}
		]
	},
	fmt: {
		useTabs: true,
		printWidth: 100,
		trailingComma: "none",
		singleAttributePerLine: true,
		sortPackageJson: false,
		// Generated compact dataset; reformatting would bloat the on-demand payload.
		ignorePatterns: ["public/openings/openings.json"]
	},
	plugins: lazyPlugins(() => [react(), tailwindcss()]),
	server: { port: 5173, proxy: chessComProxy },
	preview: { port: 5173, proxy: chessComProxy },
	resolve: {
		alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
	},
	test: {
		// The landing preview walks a 45-ply game with userEvent: fine locally,
		// over the 5s default on a cold CI runner.
		testTimeout: 15000,
		environment: "happy-dom",
		setupFiles: ["./src/test/setup.ts"],
		include: ["src/**/*.test.{ts,tsx}"],
		css: false,
		coverage: {
			provider: "v8",
			reporter: ["text", "html"],
			include: ["src/**/*.{ts,tsx}"],
			exclude: [
				"src/**/*.test.{ts,tsx}",
				"src/test/**",
				"src/components/ui/**",
				"src/main.tsx",
				"src/vite-env.d.ts"
			],
			thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 }
		}
	},
	build: {
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes("node_modules/recharts") || id.includes("node_modules/d3-")) {
						return "charts";
					}
					if (
						id.includes("node_modules/react-chessboard") ||
						id.includes("node_modules/@dnd-kit") ||
						id.includes("node_modules/chess.js")
					) {
						return "board";
					}
					return undefined;
				}
			}
		}
	}
});
