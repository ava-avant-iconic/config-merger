#!/usr/bin/env node

/**
 * Config Merger CLI
 */

const fs = require('fs');
const path = require('path');
const { mergeConfigs, validateConfig, loadConfig, ArrayStrategy } = require('./index');

// Parse CLI arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    files: [],
    arrayStrategy: ArrayStrategy.REPLACE,
    output: null,
    validate: null,
    strict: false,
    help: false
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-f' || arg === '--file') {
      options.files.push(args[++i]);
    } else if (arg === '-a' || arg === '--array-strategy') {
      const strategy = args[++i];
      if (Object.values(ArrayStrategy).includes(strategy)) {
        options.arrayStrategy = strategy;
      }
    } else if (arg === '-o' || arg === '--output') {
      options.output = args[++i];
    } else if (arg === '-v' || arg === '--validate') {
      options.validate = args[++i];
    } else if (arg === '--strict') {
      options.strict = true;
    } else if (arg === '--deep-null-override') {
      options.deepNullOverride = true;
    } else if (!arg.startsWith('-')) {
      options.files.push(arg);
    }
  }
  
  return options;
}

// Show help
function showHelp() {
  console.log(`
Config Merger CLI - Deep config merging from multiple sources

Usage:
  config-merger [options] [config-files...]

Options:
  -f, --file <path>          Add a config file (can be used multiple times)
  -a, --array-strategy <str> Array merge strategy: replace|merge|merge_unique (default: replace)
  -o, --output <path>        Write merged config to file
  -v, --validate <schema>    Validate merged config against schema file
  --strict                   Fail on missing config files
  --deep-null-override       Allow null/undefined to override existing values
  -h, --help                 Show this help message

Examples:
  config-merger config/base.json config/prod.json
  config-merger -f config.json -f override.json --array-strategy merge -o merged.json
  config-merger config.json --validate schema.json
`);
}

// Load and merge configs
function runCLI() {
  const options = parseArgs();
  
  if (options.help) {
    showHelp();
    process.exit(0);
  }
  
  try {
    const configs = options.files.map(file => {
      const content = fs.readFileSync(file, 'utf8');
      return JSON.parse(content);
    });
    
    const mergeOptions = {
      arrayStrategy: options.arrayStrategy,
      deepNullOverride: options.deepNullOverride
    };
    
    const merged = mergeConfigs(...configs, mergeOptions);
    
    // Validate if schema provided
    if (options.validate) {
      const schemaContent = fs.readFileSync(options.validate, 'utf8');
      const schema = JSON.parse(schemaContent);
      const validation = validateConfig(merged, schema);
      
      if (!validation.valid) {
        console.error('Validation errors:');
        for (const error of validation.errors) {
          console.error(`  - ${error}`);
        }
        process.exit(1);
      }
    }
    
    // Output
    const output = JSON.stringify(merged, null, 2);
    
    if (options.output) {
      fs.writeFileSync(options.output, output, 'utf8');
      console.log(`Config merged and written to ${options.output}`);
    } else {
      console.log(output);
    }
    
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  runCLI();
}

module.exports = { runCLI, parseArgs, showHelp };
