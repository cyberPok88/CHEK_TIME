import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Override de los ignores por defecto de eslint-config-next.
  // _proto/** es el prototipo del motor: no es codigo de la app.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "_proto/**",
  ]),

  {
    rules: {
      // Parametros y variables intencionalmente ignorados se prefijan con "_"
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],

      // getSession() lee de localStorage y es falsificable desde el navegador.
      // getUser() valida el JWT contra el servidor. La regla es permanente.
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name='getSession']",
          message:
            "getSession() lee la sesion de localStorage y es falsificable. Usa getUser(), que valida el JWT contra el servidor.",
        },
      ],
    },
  },
]);

export default eslintConfig;
