import assert from "node:assert/strict";
import test from "node:test";
import { csvToRecords, parseCsv } from "../src/app/_lib/dealership-csv.ts";

const config = {
  columns: [
    { key: "vehicle", label: "Vehicle" },
    { key: "stock", label: "Stock no." },
    { key: "status", label: "Status" },
  ],
  fields: [{ key: "vehicle", label: "Vehicle name" }],
  statusKey: "status",
  statuses: ["Available", "Reserved"],
};

test("parses quoted commas, quotes, and embedded newlines", () => {
  assert.deepEqual(parseCsv('"A, B","He said ""yes"""\r\n"line one\nline two",ok'), [
    ["A, B", 'He said "yes"'],
    ["line one\nline two", "ok"],
  ]);
});

test("validates the exported headings and canonicalizes statuses", () => {
  assert.deepEqual(
    csvToRecords("Status,Vehicle,Stock no.\navailable,RAV4,TY-1", config),
    [{ status: "Available", vehicle: "RAV4", stock: "TY-1" }],
  );
});

test("rejects malformed or incomplete rows", () => {
  assert.throws(() => parseCsv('"unclosed'), /unclosed quoted field/);
  assert.throws(() => parseCsv('"quoted"extra'), /after a quoted CSV field/);
  assert.throws(
    () => csvToRecords("Vehicle,Stock no.,Status\n,RAV4,Available", config),
    /missing Vehicle name/,
  );
  assert.throws(
    () => csvToRecords("Vehicle,Stock no.,Status\nRAV4,TY-1,Unknown", config),
    /unsupported status/,
  );
});
