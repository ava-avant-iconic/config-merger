/**
 * Tests for precedence rules
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mergeConfigs } from '../src/index.js';

describe('Precedence Rules', () => {
  it('should give later configs higher precedence', () => {
    const config1 = { value: 'first' };
    const config2 = { value: 'second' };
    const config3 = { value: 'third' };
    
    const result = mergeConfigs(config1, config2, config3);
    
    assert.strictEqual(result.value, 'third');
  });
  
  it('should merge configs from right to left (later overrides earlier)', () => {
    const base = { a: 1, b: 2, c: 3 };
    const override = { b: 20, d: 4 };
    
    const result = mergeConfigs(base, override);
    
    assert.deepStrictEqual(result, { a: 1, b: 20, c: 3, d: 4 });
  });
  
  it('should handle multiple configs with overlapping keys', () => {
    const config1 = { 
      server: { host: 'localhost', port: 3000 },
      database: { name: 'db1' }
    };
    const config2 = { 
      server: { port: 8080 },
      database: { name: 'db2', host: 'dbhost' }
    };
    const config3 = {
      server: { ssl: true }
    };
    
    const result = mergeConfigs(config1, config2, config3);
    
    assert.deepStrictEqual(result, {
      server: { host: 'localhost', port: 8080, ssl: true },
      database: { name: 'db2', host: 'dbhost' }
    });
  });
  
  it('should preserve non-overlapping keys from all configs', () => {
    const config1 = { a: 1 };
    const config2 = { b: 2 };
    const config3 = { c: 3 };
    
    const result = mergeConfigs(config1, config2, config3);
    
    assert.deepStrictEqual(result, { a: 1, b: 2, c: 3 });
  });
  
  it('should handle deeply nested overrides correctly', () => {
    const config1 = {
      level1: {
        level2: {
          level3: {
            value: 'original'
          },
          other: 'keep'
        }
      }
    };
    const config2 = {
      level1: {
        level2: {
          level3: {
            value: 'override'
          }
        }
      }
    };
    
    const result = mergeConfigs(config1, config2);
    
    assert.strictEqual(result.level1.level2.level3.value, 'override');
    assert.strictEqual(result.level1.level2.other, 'keep');
  });
  
  it('should handle primitive type overrides', () => {
    const config1 = { 
      number: 42,
      string: 'hello',
      boolean: true,
      obj: { nested: true }
    };
    const config2 = {
      number: '42', // Type change
      string: 'world',
      boolean: false,
      obj: 'not-an-object' // Type change
    };
    
    const result = mergeConfigs(config1, config2);
    
    assert.strictEqual(result.number, '42');
    assert.strictEqual(result.string, 'world');
    assert.strictEqual(result.boolean, false);
    assert.strictEqual(result.obj, 'not-an-object');
  });
  
  it('should handle empty configs in sequence', () => {
    const config1 = { a: 1 };
    const config2 = {};
    const config3 = { b: 2 };
    
    const result = mergeConfigs(config1, config2, config3);
    
    assert.deepStrictEqual(result, { a: 1, b: 2 });
  });
  
  it('should return empty object for no configs', () => {
    const result = mergeConfigs();
    assert.deepStrictEqual(result, {});
  });
  
  it('should return clone of single config', () => {
    const config = { a: 1, b: 2 };
    const result = mergeConfigs(config);
    
    assert.deepStrictEqual(result, config);
    assert.notStrictEqual(result, config); // Should be a clone
  });
});
