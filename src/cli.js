#!/usr/bin/env node

/**
 * Config Merger CLI - Enhanced version with multiple formats and strategies
 */

import { Command } from 'commander';
import fs from 'fs';
import path from 'path';
import { mergeConfigs, validateConfig, ArrayStrategy } from './index.js';

// Import format parsers
import yaml from 'js-yaml';
import toml from 'toml';

const program = new Command();

program
  .name('config-merger')
  .description('Deep config merging from multiple sources (JSON, YAML, TOML)')
  .version('1.0.0');

// Merge strategies
const MergeStrategy = {
  DEEP: 'deep',
  SHALLOW: 'shallow',
  REPLACE: 'replace'
};

// File format detection
function detectFormat(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.json':
      return 'json';
    case '.yaml':
    case '.yml':
      return 'yaml';
    case '.toml':
      return 'toml';
    default:
      return 'json'; // Default to JSON
  }
}

// Parse config file based on format
function parseConfig(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const format = detectFormat(filePath);

  switch (format) {
    case 'yaml':
      return yaml.load(content);
    case 'toml':
      return toml.parse(content);
    case 'json':
    default:
      return JSON.parse(content);
  }
}

// Stringify config based on format
function stringifyConfig(config, format) {
  switch (format) {
    case 'yaml':
      return yaml.dump(config, { indent: 2 });
    case 'toml':
      return toml.stringify(config);
    case 'json':
    default:
      return JSON.stringify(config, null, 2);
  }
}

// Validate config file syntax
function validateSyntax(filePath) {
  try {
    parseConfig(filePath);
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      error: `Syntax error in ${path.basename(filePath)}: ${error.message}`
    };
  }
}

// Command: merge
program
  .command('merge <output-file> [input-files...]')
  .description('Merge multiple config files into one')
  .option('-s, --strategy <strategy>', 'Merge strategy: deep|shallow|replace', 'deep')
  .option('-a, --array-mode <mode>', 'Array merge mode: concat|replace|merge-index', 'concat')
  .option('--output-format <format>', 'Output format: json|yaml|toml (default: auto-detect)', null)
  .option('--no-pretty', 'Disable pretty printing')
  .option('--dry-run', 'Show what would be merged without writing')
  .option('-v, --verbose', 'Show detailed merge information')
  .option('--schema <schema-file>', 'Validate merged config against JSON schema')
  .action(async (outputFile, inputFiles, options) => {
    try {
      // Validate merge strategy
      if (!Object.values(MergeStrategy).includes(options.strategy)) {
        console.error(`Error: Invalid merge strategy "${options.strategy}". Use: ${Object.values(MergeStrategy).join(', ')}`);
        process.exit(1);
      }

      // Validate array mode
      const validArrayModes = ['concat', 'replace', 'merge-index'];
      if (!validArrayModes.includes(options.arrayMode)) {
        console.error(`Error: Invalid array mode "${options.arrayMode}". Use: ${validArrayModes.join(', ')}`);
        process.exit(1);
      }

      // Load input files
      if (inputFiles.length === 0) {
        console.error('Error: At least one input file is required');
        process.exit(1);
      }

      const configs = [];
      for (const file of inputFiles) {
        // Validate file exists
        if (!fs.existsSync(file)) {
          console.error(`Error: File not found: ${file}`);
          process.exit(1);
        }

        // Validate syntax
        const syntax = validateSyntax(file);
        if (!syntax.valid) {
          console.error(syntax.error);
          process.exit(1);
        }

        const config = parseConfig(file);
        const format = detectFormat(file);

        if (options.verbose) {
          console.log(`Loaded ${path.basename(file)} (${format}): ${Object.keys(config).length} keys`);
        }

        configs.push(config);
      }

      // Map array mode to ArrayStrategy
      let arrayStrategy;
      switch (options.arrayMode) {
        case 'replace':
          arrayStrategy = ArrayStrategy.REPLACE;
          break;
        case 'merge-index':
          arrayStrategy = ArrayStrategy.MERGE;
          break;
        case 'concat':
        default:
          arrayStrategy = ArrayStrategy.MERGE_UNIQUE;
          break;
      }

      // Determine merge options based on strategy
      let mergeOptions = {
        arrayStrategy,
        deepNullOverride: true
      };

      // Apply merge strategy
      let merged;
      switch (options.strategy) {
        case MergeStrategy.REPLACE:
          // Replace strategy: only keep last config
          merged = { ...configs[configs.length - 1] };
          break;
        case MergeStrategy.SHALLOW:
          // Shallow merge: only top-level keys
          merged = configs.reduce((acc, config) => ({ ...acc, ...config }), {});
          break;
        case MergeStrategy.DEEP:
        default:
          // Deep merge: recursive merging
          merged = mergeConfigs(...configs, mergeOptions);
          break;
      }

      // Validate against schema if provided
      if (options.schema) {
        if (!fs.existsSync(options.schema)) {
          console.error(`Error: Schema file not found: ${options.schema}`);
          process.exit(1);
        }

        const schema = parseConfig(options.schema);
        const validation = validateConfig(merged, schema);

        if (!validation.valid) {
          console.error('Validation failed:');
          for (const error of validation.errors) {
            console.error(`  • ${error}`);
          }
          process.exit(1);
        }

        if (options.verbose) {
          console.log(`Validated against schema: ${path.basename(options.schema)}`);
        }
      }

      // Detect output format
      const outputFormat = options.outputFormat || detectFormat(outputFile);

      // Generate output
      const output = stringifyConfig(merged, options.pretty ? outputFormat : 'json-compact');

      // Dry-run or write file
      if (options.dryRun) {
        console.log('Dry-run: Would write the following to', outputFile);
        console.log('');
        console.log(output);
      } else {
        // Ensure output directory exists
        const outputDir = path.dirname(outputFile);
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        fs.writeFileSync(outputFile, output, 'utf-8');
        console.log(`✅ Merged ${inputFiles.length} config(s) into ${outputFile}`);

        if (options.verbose) {
          console.log(`   Strategy: ${options.strategy}`);
          console.log(`   Array mode: ${options.arrayMode}`);
          console.log(`   Format: ${outputFormat}`);
          console.log(`   Keys: ${Object.keys(merged).length}`);
        }
      }

      process.exit(0);
    } catch (error) {
      console.error(`Error: ${error.message}`);
      if (options.verbose) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

// Command: validate
program
  .command('validate <config-file>')
  .description('Validate a config file (syntax and structure)')
  .option('-s, --schema <schema-file>', 'Validate against JSON schema')
  .option('-v, --verbose', 'Show detailed validation information')
  .action(async (configFile, options) => {
    try {
      // Check file exists
      if (!fs.existsSync(configFile)) {
        console.error(`Error: File not found: ${configFile}`);
        process.exit(1);
      }

      const format = detectFormat(configFile);

      // Validate syntax
      const syntax = validateSyntax(configFile);
      if (!syntax.valid) {
        console.error(`❌ Syntax validation failed:`);
        console.error(`   ${syntax.error}`);
        process.exit(1);
      }

      console.log(`✅ Syntax validation passed (${format})`);

      // Validate against schema if provided
      if (options.schema) {
        if (!fs.existsSync(options.schema)) {
          console.error(`Error: Schema file not found: ${options.schema}`);
          process.exit(1);
        }

        const config = parseConfig(configFile);
        const schema = parseConfig(options.schema);
        const validation = validateConfig(config, schema);

        if (!validation.valid) {
          console.error(`❌ Schema validation failed:`);
          for (const error of validation.errors) {
            console.error(`   • ${error}`);
          }
          process.exit(1);
        }

        console.log(`✅ Schema validation passed`);
      }

      if (options.verbose) {
        const config = parseConfig(configFile);
        console.log(`\nConfig structure:`);
        console.log(`   Keys: ${Object.keys(config).length}`);
        console.log(`   Format: ${format}`);
      }

      process.exit(0);
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

// Parse arguments
program.parse(process.argv);
