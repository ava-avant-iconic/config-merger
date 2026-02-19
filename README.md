# Config Merger

Deep config merging from multiple sources with precedence rules, schema validation, and CLI interface.

## Features

- **Deep merging**: Merge nested objects with intelligent precedence
- **Array strategies**: Configure how arrays are merged (replace, merge, merge_unique)
- **Multiple sources**: Load configs from files, environment variables, CLI args, and base objects
- **Schema validation**: Validate merged configs against JSON Schema-like rules
- **Null handling**: Configurable null/undefined override behavior
- **CLI tool**: Command-line interface for config merging workflows

## Installation

```bash
npm install config-merger
```

## Usage

### Node.js API

```javascript
const { mergeConfigs, validateConfig, loadConfig, ArrayStrategy } = require('config-merger');

// Merge multiple configs with default behavior
const merged = mergeConfigs(
  { server: { host: 'localhost', port: 3000 } },
  { server: { port: 8080 }, debug: true }
);
// Result: { server: { host: 'localhost', port: 8080 }, debug: true }

// Use array merge strategy
const merged = mergeConfigs(
  { items: [1, 2, 3] },
  { items: [4, 5] },
  { arrayStrategy: ArrayStrategy.MERGE }
);
// Result: { items: [4, 5, 3] }

// Load from multiple sources
const config = loadConfig({
  base: { name: 'app', port: 3000 },
  files: ['config/defaults.json', 'config/local.json'],
  env: { prefix: 'APP_' },
  cli: parsedArgs
});

// Validate config
const schema = {
  name: { required: true, type: 'string' },
  port: { required: true, type: 'number', min: 1024, max: 65535 }
};
const validation = validateConfig(config, schema);
if (!validation.valid) {
  console.error('Validation errors:', validation.errors);
}
```

### CLI

```bash
# Merge two config files
config-merger config/base.json config/override.json

# Use array merge strategy
config-merger --array-strategy merge config1.json config2.json

# Output to file
config-merger -f config.json -f override.json -o merged.json

# Validate against schema
config-merger config.json --validate schema.json

# Full example
config-merger \
  --array-strategy merge_unique \
  --output merged.json \
  --validate schema.json \
  defaults.json production.json
```

## Merge Strategies

### ArrayStrategy.REPLACE (default)
Later config arrays completely replace earlier ones:
```javascript
mergeConfigs({ items: [1, 2] }, { items: [3, 4] });
// Result: { items: [3, 4] }
```

### ArrayStrategy.MERGE
Merge arrays by index, keeping all values:
```javascript
mergeConfigs(
  { items: [1, 2, 3] },
  { items: [4, 5] },
  { arrayStrategy: ArrayStrategy.MERGE }
);
// Result: { items: [4, 5, 3] }
```

### ArrayStrategy.MERGE_UNIQUE
Merge arrays and deduplicate values:
```javascript
mergeConfigs(
  { tags: ['node', 'js'] },
  { tags: ['js', 'typescript'] },
  { arrayStrategy: ArrayStrategy.MERGE_UNIQUE }
);
// Result: { tags: ['node', 'js', 'typescript'] }
```

## Schema Validation

Validate configs using a JSON Schema-like object:

```javascript
const schema = {
  name: { required: true, type: 'string' },
  port: { required: true, type: 'number', min: 1024, max: 65535 },
  environment: { enum: ['development', 'production', 'test'] },
  email: { type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  database: {
    properties: {
      host: { required: true, type: 'string' },
      port: { required: true, type: 'number' }
    }
  }
};
```

## Precedence Rules

Configs are merged from left to right, with later configs taking precedence:

1. Base config (lowest priority)
2. File configs (in order specified)
3. Environment variables
4. CLI arguments (highest priority)

## CLI Options

```
-f, --file <path>          Add a config file (can be used multiple times)
-a, --array-strategy <str> Array merge strategy: replace|merge|merge_unique
-o, --output <path>        Write merged config to file
-v, --validate <schema>    Validate merged config against schema file
--strict                   Fail on missing config files
--deep-null-override       Allow null/undefined to override existing values
-h, --help                 Show help message
```

## API Reference

### `mergeConfigs(...configs, options)`

Merge multiple config objects.

- `configs` - Config objects to merge (later ones have higher precedence)
- `options.arrayStrategy` - Array merge strategy (default: 'replace')
- `options.deepNullOverride` - Allow null/undefined to override values (default: false)

### `validateConfig(config, schema)`

Validate config against schema rules.

- Returns `{ valid: boolean, errors: string[] }`

### `loadConfig(sources, options)`

Load config from multiple sources.

- `sources.base` - Base config object
- `sources.files` - Array of file paths
- `sources.env` - { prefix, keys } for environment variables
- `sources.cli` - CLI arguments object
- `options` - Passed to mergeConfigs

## License

MIT
