const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const source = fs.readFileSync(path.join(process.cwd(), "src", "legacy", "engine.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    esModuleInterop: true,
  },
}).outputText;

const testModule = new Module(path.join(process.cwd(), "engine.reconciliation.test.cjs"), module);
testModule.filename = path.join(process.cwd(), "engine.reconciliation.test.cjs");
testModule.paths = Module._nodeModulePaths(process.cwd());
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent === testModule && request === "papaparse") return {};
  if (parent === testModule && request === "xlsx") return {};
  if (parent === testModule && request === "./pdfWorkerClient") return { extractPdfTextInWorker: async () => "" };
  if (parent === testModule && request === "fflate") {
    return { strFromU8: () => "", strToU8: () => new Uint8Array(), unzipSync: () => ({}), zipSync: () => new Uint8Array() };
  }
  return originalLoad.call(this, request, parent, isMain);
};

try {
  testModule._compile(compiled, testModule.filename);
} finally {
  Module._load = originalLoad;
}

const { runReconciliation } = testModule.exports;
const fields = [
  { fieldKey: "clientReference", sourceColumn: 0, targetColumn: 0 },
  { fieldKey: "email", sourceColumn: 1, targetColumn: 1 },
];
const table = (sourceName, rows) => ({ headers: ["Reference", "Email"], rows, sourceName });

{
  const result = runReconciliation(
    table("source.csv", [["INV-001", "a@example.com"], ["INV-001", "a@example.com"]]),
    table("target.csv", [["INV-001", "a@example.com"]]),
    fields,
    "clientReference"
  );
  assert.equal(result.summary.matched, 0, "duplicate source keys must never be auto-matched");
  assert.equal(result.summary.unmatched, 3, "ambiguous source rows and the unconsumed target must remain visible");
  assert.equal(result.summary.duplicates, 1, "the repeated source key must be counted");
  assert.equal(result.records[1].status, "Unmatched Source");
}

{
  const result = runReconciliation(
    table("source.csv", [["INV-002", "b@example.com"]]),
    table("target.csv", [["INV-002", "b@example.com"], ["INV-002", "b@example.com"]]),
    fields,
    "clientReference"
  );
  assert.equal(result.summary.matched, 0, "duplicate target keys must never be auto-matched");
  assert.equal(result.summary.unmatched, 3, "the source and both ambiguous target rows must remain visible");
  assert.equal(result.summary.duplicates, 1, "duplicate target rows must be counted without crashing");
  assert.equal(result.records[1].status, "Unmatched Target");
}

{
  const result = runReconciliation(
    table("source.csv", [["INV-003", "c@example.com"]]),
    table("target.csv", [["", "missing-key@example.com"]]),
    fields,
    "clientReference"
  );
  assert.equal(result.summary.unmatched, 2, "records with missing keys on either side must remain visible");
  assert.ok(result.quality.some((issue) => issue.issue === "Missing reconciliation key"));
}

assert.throws(
  () => runReconciliation(table("source.csv", [["x", "x@example.com"]]), table("target.csv", [["x", "x@example.com"]]), [], "clientReference"),
  /at least one mapped field/i
);

console.log("Reconciliation regression tests passed (ambiguous duplicate keys, no row reuse, missing keys, and invalid mappings).");
