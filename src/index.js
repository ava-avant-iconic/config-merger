/**
 * Config Merger - Deep config merging from multiple sources
 */

/**
 * Merge strategies for arrays
 */
const ArrayStrategy = {
  REPLACE: 'replace', // Replace arrays completely
  MERGE: 'merge', // Merge by index
  MERGE_UNIQUE: 'merge_unique' // Merge and deduplicate
};

/**
 * Deep merge multiple config objects with precedence rules
 * @param {...Object} args - Config objects to merge (later ones have higher precedence), with optional options as last arg
 * @returns {Object} Merged config object
 */
function mergeConfigs(...args) {
  // Check if last arg is options object
  const lastArg = args[args.length - 1];
  const isOptions = lastArg && 
                    typeof lastArg === 'object' && 
                    !Array.isArray(lastArg) &&
                    ('arrayStrategy' in lastArg || 'deepNullOverride' in lastArg);
  
  const configs = isOptions ? args.slice(0, -1) : args;
  
  const opts = isOptions ? lastArg : {
    arrayStrategy: ArrayStrategy.REPLACE,
    deepNullOverride: false
  };
  
  // Filter out null/undefined configs
  const validConfigs = configs.filter(c => c != null);
  
  if (validConfigs.length === 0) return {};
  if (validConfigs.length === 1) return { ...validConfigs[0] };
  
  return validConfigs.reduce((acc, config) => deepMerge(acc, config, opts));
}

/**
 * Deep merge two objects
 */
function deepMerge(target, source, options) {
  if (source == null) return target;
  if (target == null) return { ...source };
  
  const result = { ...target };
  
  for (const key of Object.keys(source)) {
    const sourceValue = source[key];
    const targetValue = target[key];
    
    // Handle null/undefined override
    if (sourceValue == null) {
      if (options.deepNullOverride || !(key in result)) {
        result[key] = sourceValue;
      }
      continue;
    }
    
    // Both are objects - deep merge
    if (isObject(sourceValue) && isObject(targetValue)) {
      result[key] = deepMerge(targetValue, sourceValue, options);
    }
    // Both are arrays - apply array strategy
    else if (Array.isArray(sourceValue) && Array.isArray(targetValue)) {
      result[key] = mergeArrays(targetValue, sourceValue, options.arrayStrategy);
    }
    // Otherwise, source value takes precedence
    else {
      result[key] = sourceValue;
    }
  }
  
  return result;
}

/**
 * Merge two arrays based on strategy
 */
function mergeArrays(target, source, strategy) {
  switch (strategy) {
    case ArrayStrategy.MERGE:
      // Source overrides by index, remaining target values appended
      const merged = [...source];
      for (let i = source.length; i < target.length; i++) {
        merged.push(target[i]);
      }
      return merged;
    case ArrayStrategy.MERGE_UNIQUE:
      const mergedUnique = [...target];
      for (const item of source) {
        if (!mergedUnique.includes(item)) {
          mergedUnique.push(item);
        }
      }
      return mergedUnique;
    case ArrayStrategy.REPLACE:
    default:
      return [...source];
  }
}

/**
 * Check if value is a plain object
 */
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validate config against a schema
 * @param {Object} config - Config to validate
 * @param {Object} schema - JSON Schema-like validation rules
 * @returns {Object} { valid: boolean, errors: string[] }
 */
function validateConfig(config, schema) {
  const errors = [];
  
  for (const [key, rules] of Object.entries(schema)) {
    const value = config[key];
    
    // Check required
    if (rules.required && (value === undefined || value === null)) {
      errors.push(`${key} is required`);
      continue;
    }
    
    // Skip further validation if not required and missing
    if (value === undefined || value === null) {
      continue;
    }
    
    // Type validation
    if (rules.type && typeof value !== rules.type) {
      errors.push(`${key} must be ${rules.type}, got ${typeof value}`);
    }
    
    // Enum validation
    if (rules.enum && !rules.enum.includes(value)) {
      errors.push(`${key} must be one of: ${rules.enum.join(', ')}`);
    }
    
    // Range validation for numbers
    if (typeof value === 'number') {
      if (rules.min !== undefined && value < rules.min) {
        errors.push(`${key} must be >= ${rules.min}, got ${value}`);
      }
      if (rules.max !== undefined && value > rules.max) {
        errors.push(`${key} must be <= ${rules.max}, got ${value}`);
      }
    }
    
    // String pattern validation
    if (rules.pattern && typeof value === 'string' && !rules.pattern.test(value)) {
      errors.push(`${key} does not match required pattern`);
    }
    
    // Nested object validation
    if (rules.properties && isObject(value)) {
      const nested = validateConfig(value, rules.properties);
      errors.push(...nested.errors.map(e => `${key}.${e}`));
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Load config from multiple sources
 * @param {Object} sources - Config sources
 * @param {Object} sources.env - Environment variables (prefix can be specified)
 * @param {Object[]} sources.files - Array of file paths to load (in order of precedence)
 * @param {Object} sources.cli - CLI arguments object
 * @param {Object} options - Merge options
 * @returns {Object} Merged config
 */
function loadConfig(sources = {}, options = {}) {
  const configs = [];
  const { strictFileLoading, arrayStrategy, deepNullOverride } = options;
  
  // Add base config if provided
  if (sources.base) {
    configs.push(sources.base);
  }
  
  // Add file configs
  if (sources.files && Array.isArray(sources.files)) {
    for (const file of sources.files) {
      try {
        const fs = require('fs');
        const content = fs.readFileSync(file, 'utf8');
        const parsed = JSON.parse(content);
        configs.push(parsed);
      } catch (err) {
        if (strictFileLoading) {
          throw new Error(`Failed to load config file: ${file} - ${err.message}`);
        }
        // Ignore errors in non-strict mode
      }
    }
  }
  
  // Add env vars
  if (sources.env) {
    const envConfig = {};
    const prefix = sources.env.prefix || '';
    for (const [key, value] of Object.entries(process.env)) {
      if (key.startsWith(prefix) && prefix.length > 0) {
        const configKey = key.slice(prefix.length).toLowerCase().replace(/_/g, '.');
        setNestedValue(envConfig, configKey, value);
      } else if (prefix === '' && sources.env.keys) {
        // Only include specific keys if no prefix
        if (sources.env.keys.includes(key)) {
          envConfig[key] = value;
        }
      }
    }
    if (Object.keys(envConfig).length > 0) {
      configs.push(envConfig);
    }
  }
  
  // Add CLI args
  if (sources.cli) {
    configs.push(flattenObject(sources.cli));
  }
  
  // Extract merge options (excluding loadConfig-specific options)
  const mergeOptions = {};
  if (arrayStrategy) mergeOptions.arrayStrategy = arrayStrategy;
  if (deepNullOverride !== undefined) mergeOptions.deepNullOverride = deepNullOverride;
  
  return mergeConfigs(...configs, mergeOptions);
}

/**
 * Set a nested value using dot notation
 */
function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  let current = obj;
  
  for (let i = 0; i < keys.length - 1; i++) {
    if (!(keys[i] in current)) {
      current[keys[i]] = {};
    }
    current = current[keys[i]];
  }
  
  current[keys[keys.length - 1]] = value;
}

/**
 * Flatten nested object to dot notation
 */
function flattenObject(obj, prefix = '') {
  const result = {};
  
  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;
    
    if (isObject(value) && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value, newKey));
    } else {
      result[newKey] = value;
    }
  }
  
  return result;
}

module.exports = {
  mergeConfigs,
  validateConfig,
  loadConfig,
  ArrayStrategy
};
