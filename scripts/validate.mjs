// Checks plugin.json and mcp.json against the official Agent Plugins schemas (the version in $schema).
import { readFile } from 'node:fs/promises';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

let failed = false;
for (const file of ['plugin.json', 'mcp.json']) {
  const data = JSON.parse(await readFile(file, 'utf8'));
  const response = await fetch(data.$schema);
  if (!response.ok) throw new Error(`${file}: cannot fetch ${data.$schema} (${response.status})`);
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(await response.json());
  if (validate(data)) {
    console.log(`${file}: valid against ${data.$schema}`);
  } else {
    failed = true;
    console.error(`${file}: ${JSON.stringify(validate.errors, null, 2)}`);
  }
}

// `.mcp.json` is the same servers in the native format of Grok Build (and Claude Code), which
// read `.mcp.json` and refuse the Agent Plugins value `streamable-http`. Each remote server must
// have the same name, URL, and headers, with `type: "http"`. Standard clients read only mcp.json.
try {
  const standard = JSON.parse(await readFile('mcp.json', 'utf8')).mcpServers;
  const native = JSON.parse(await readFile('.mcp.json', 'utf8')).mcpServers ?? {};
  const expected = Object.fromEntries(
    Object.entries(standard)
      .filter(([, server]) => server.type === 'streamable-http')
      .map(([name, { url, headers }]) => [name, { type: 'http', url, ...(headers && { headers }) }]),
  );
  if (JSON.stringify(native) === JSON.stringify(expected)) {
    console.log('.mcp.json: mirrors the remote servers of mcp.json with type "http"');
  } else {
    failed = true;
    console.error(`.mcp.json: expected mcpServers ${JSON.stringify(expected)}, found ${JSON.stringify(native)}`);
  }
} catch (error) {
  failed = true;
  console.error(`.mcp.json: ${error.message}`);
}
process.exit(failed ? 1 : 0);
