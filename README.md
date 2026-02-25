# mcp-csv-tools

Parse, filter, aggregate, and transform CSV data without external dependencies.

> **Free API** — No API key required.

## Tools

| Tool | Description |
|------|-------------|
| `parse_csv` | Parse CSV text into structured data. |
| `read_csv_file` | Read and parse a CSV file from disk. |
| `filter_csv` | Filter CSV rows by column value. |
| `aggregate_csv` | Aggregate CSV data (count, sum, avg, min, max) by group. |
| `csv_to_json` | Convert CSV to JSON array. |

## Installation

```bash
git clone https://github.com/PetrefiedThunder/mcp-csv-tools.git
cd mcp-csv-tools
npm install
npm run build
```

## Usage with Claude Desktop

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "csv-tools": {
      "command": "node",
      "args": ["/path/to/mcp-csv-tools/dist/index.js"]
    }
  }
}
```

## Usage with npx

```bash
npx mcp-csv-tools
```

## License

MIT
