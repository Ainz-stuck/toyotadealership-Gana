import type { DataRow, PageConfig } from "./dealership";

const maxFileSize = 5 * 1024 * 1024;
const maxRows = 500;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i]!;
    if (quoted) {
      if (character === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (character === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        field += character;
      }
    } else if (closedQuote && character === ",") {
      row.push(field);
      field = "";
      closedQuote = false;
    } else if (closedQuote && (character === "\r" || character === "\n")) {
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      closedQuote = false;
      if (character === "\r" && text[i + 1] === "\n") i += 1;
    } else if (closedQuote) {
      throw new Error("Unexpected content after a quoted CSV field.");
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\r" || character === "\n") {
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[i + 1] === "\n") i += 1;
    } else if (character === '"') {
      throw new Error("A quote appears in an unquoted CSV field.");
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export function csvToRecords(text: string, config: PageConfig): DataRow[] {
  const rows = parseCsv(text);
  const headers = rows.shift()?.map((header) => header.trim().replace(/^\uFEFF/, "")) ?? [];
  if (!headers.length) throw new Error("The CSV file is empty.");
  if (new Set(headers.map((header) => header.toLowerCase())).size !== headers.length) {
    throw new Error("The CSV has duplicate column headings.");
  }

  const expectedHeaders = config.columns.map((column) => column.label);
  const missing = expectedHeaders.filter((header) => !headers.includes(header));
  const unexpected = headers.filter((header) => !expectedHeaders.includes(header));
  if (missing.length || unexpected.length) {
    throw new Error(
      `Use the exported CSV headings. ${missing.length ? `Missing: ${missing.join(", ")}. ` : ""}${unexpected.length ? `Unexpected: ${unexpected.join(", ")}.` : ""}`.trim(),
    );
  }
  if (!rows.length) throw new Error("The CSV has no records to import.");
  if (rows.length > maxRows) throw new Error(`Import up to ${maxRows} records at a time.`);

  const records = rows.map((values, index) => {
    if (values.length !== headers.length) {
      throw new Error(`Row ${index + 2} has ${values.length} values; expected ${headers.length}.`);
    }
    return Object.fromEntries(
      config.columns.map((column) => [
        column.key,
        values[headers.indexOf(column.label)]!.trim(),
      ]),
    ) as DataRow;
  });

  const fieldLabels = new Map(config.fields.map((field) => [field.key, field.label]));
  for (const [index, record] of records.entries()) {
    const missingField = [...fieldLabels].find(([key]) => !record[key]?.trim());
    if (missingField) {
      throw new Error(`Row ${index + 2} is missing ${missingField[1]}.`);
    }
    if (config.statusKey && config.statuses) {
      const status = record[config.statusKey]!;
      const normalized = config.statuses.find(
        (option) => option.toLowerCase() === status.toLowerCase(),
      );
      if (!normalized) {
        throw new Error(`Row ${index + 2} has an unsupported status: ${status}.`);
      }
      record[config.statusKey] = normalized;
    }
  }

  return records;
}

export function validateCsvFile(file: File): void {
  if (file.size > maxFileSize) throw new Error("Choose a CSV file smaller than 5 MB.");
  if (!file.name.toLowerCase().endsWith(".csv")) throw new Error("Choose a .csv file.");
}
