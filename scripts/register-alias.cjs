/** Lets a TypeScript check run under plain node: resolves the console's "@/" imports to src/. Use: node -r ./scripts/register-alias.cjs -r sucrase/register scripts/check-x.ts */
const Module = require("module"), path = require("path");
const orig = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) { return orig.call(this, request.startsWith("@/") ? path.join(__dirname, "../src", request.slice(2)) : request, ...rest); };
try { global.React = global.React || require("react"); } catch {} // checks that import .tsx components run with sucrase classic JSX
