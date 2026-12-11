import base from "./playwright.config";

// Temporary: run the suite against an already-running dev server on port 3000.
export default { ...base, webServer: undefined, use: { ...base.use, baseURL: "http://localhost:3000" } };
