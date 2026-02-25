#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "fs";

function parseCSV(text: string, delimiter = ","): { headers: string[]; rows: string[][] } {
  const lines = text.trim().split("\n");
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseLine(lines[0], delimiter);
  const rows = lines.slice(1).map((l) => parseLine(l, delimiter));
  return { headers, rows };
}

function parseLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else current += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === delimiter) { result.push(current.trim()); current = ""; }
      else current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function toObjects(headers: string[], rows: string[][]): Record<string, string>[] {
  return rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] || ""])));
}

const server = new McpServer({ name: "mcp-csv-tools", version: "1.0.0" });

server.tool("parse_csv", "Parse CSV text into structured data.", {
  csv: z.string().describe("CSV content as string"),
  delimiter: z.string().default(","),
  limit: z.number().optional().describe("Max rows to return"),
}, async ({ csv, delimiter, limit }) => {
  const { headers, rows } = parseCSV(csv, delimiter);
  const data = toObjects(headers, limit ? rows.slice(0, limit) : rows);
  return { content: [{ type: "text" as const, text: JSON.stringify({ rowCount: rows.length, headers, data }, null, 2) }] };
});

server.tool("read_csv_file", "Read and parse a CSV file from disk.", {
  filePath: z.string().describe("Path to CSV file"),
  delimiter: z.string().default(","),
  limit: z.number().optional(),
}, async ({ filePath, delimiter, limit }) => {
  const text = readFileSync(filePath, "utf-8");
  const { headers, rows } = parseCSV(text, delimiter);
  const data = toObjects(headers, limit ? rows.slice(0, limit) : rows);
  return { content: [{ type: "text" as const, text: JSON.stringify({ rowCount: rows.length, headers, data }, null, 2) }] };
});

server.tool("filter_csv", "Filter CSV rows by column value.", {
  csv: z.string(),
  column: z.string().describe("Column name to filter on"),
  value: z.string().describe("Value to match (case-insensitive contains)"),
  delimiter: z.string().default(","),
}, async ({ csv, column, value, delimiter }) => {
  const { headers, rows } = parseCSV(csv, delimiter);
  const colIdx = headers.findIndex((h) => h.toLowerCase() === column.toLowerCase());
  if (colIdx === -1) throw new Error(`Column "${column}" not found. Available: ${headers.join(", ")}`);
  const filtered = rows.filter((r) => r[colIdx]?.toLowerCase().includes(value.toLowerCase()));
  return { content: [{ type: "text" as const, text: JSON.stringify({ matchCount: filtered.length, headers, data: toObjects(headers, filtered) }, null, 2) }] };
});

server.tool("aggregate_csv", "Aggregate CSV data (count, sum, avg, min, max) by group.", {
  csv: z.string(),
  groupBy: z.string().describe("Column to group by"),
  valueColumn: z.string().describe("Column to aggregate"),
  operation: z.enum(["count", "sum", "avg", "min", "max"]),
  delimiter: z.string().default(","),
}, async ({ csv, groupBy, valueColumn, operation, delimiter }) => {
  const { headers, rows } = parseCSV(csv, delimiter);
  const groupIdx = headers.findIndex((h) => h.toLowerCase() === groupBy.toLowerCase());
  const valIdx = headers.findIndex((h) => h.toLowerCase() === valueColumn.toLowerCase());
  if (groupIdx === -1) throw new Error(`Column "${groupBy}" not found`);
  if (valIdx === -1) throw new Error(`Column "${valueColumn}" not found`);

  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const key = row[groupIdx] || "(empty)";
    const val = parseFloat(row[valIdx]);
    if (!groups.has(key)) groups.set(key, []);
    if (!isNaN(val)) groups.get(key)!.push(val);
  }

  const results: Record<string, any>[] = [];
  for (const [key, values] of groups) {
    let result: number;
    switch (operation) {
      case "count": result = values.length; break;
      case "sum": result = values.reduce((a, b) => a + b, 0); break;
      case "avg": result = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0; break;
      case "min": result = Math.min(...values); break;
      case "max": result = Math.max(...values); break;
    }
    results.push({ [groupBy]: key, [operation]: Math.round(result * 100) / 100 });
  }

  return { content: [{ type: "text" as const, text: JSON.stringify(results, null, 2) }] };
});

server.tool("csv_to_json", "Convert CSV to JSON array.", {
  csv: z.string(),
  delimiter: z.string().default(","),
}, async ({ csv, delimiter }) => {
  const { headers, rows } = parseCSV(csv, delimiter);
  return { content: [{ type: "text" as const, text: JSON.stringify(toObjects(headers, rows), null, 2) }] };
});

async function main() { const t = new StdioServerTransport(); await server.connect(t); }
main().catch((e) => { console.error("Fatal:", e); process.exit(1); });
