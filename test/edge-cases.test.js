/**
 * Tests for edge cases (null/undefined handling)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mergeConfigs } from '../src/index.js';

describe('Edge Cases - Null/Undefined', () => {
  describe('Without deepNullOverride (default)', () => {
    it('should skip null values in later config', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { a: null, b: 3 };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, 1); // Kept from config1
      assert.strictEqual(result.b, 3); // Overridden by config2
    });
    
    it('should skip undefined values in later config', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { a: undefined, b: 3 };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, 1); // Kept from config1
      assert.strictEqual(result.b, 3); // Overridden by config2
    });
    
    it('should allow null/undefined for new keys', () => {
      const config1 = { a: 1 };
      const config2 = { b: null, c: undefined };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, 1);
      assert.strictEqual(result.b, null); // New key with null
      assert.strictEqual(result.c, undefined); // New key with undefined
    });
    
    it('should handle nested null values', () => {
      const config1 = { nested: { a: 1, b: 2 } };
      const config2 = { nested: { a: null, c: 3 } };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.nested.a, 1); // Kept
      assert.strictEqual(result.nested.b, 2);
      assert.strictEqual(result.nested.c, 3);
    });
    
    it('should handle null object replacement', () => {
      const config1 = { obj: { a: 1, b: 2 } };
      const config2 = { obj: null };
      
      const result = mergeConfigs(config1, config2);
      
      assert.deepStrictEqual(result.obj, { a: 1, b: 2 }); // Kept, not null
    });
    
    it('should handle null array replacement', () => {
      const config1 = { arr: [1, 2, 3] };
      const config2 = { arr: null };
      
      const result = mergeConfigs(config1, config2);
      
      assert.deepStrictEqual(result.arr, [1, 2, 3]); // Kept, not null
    });
  });
  
  describe('With deepNullOverride enabled', () => {
    it('should allow null to override existing values', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { a: null, b: 3 };
      
      const result = mergeConfigs(config1, config2, { deepNullOverride: true });
      
      assert.strictEqual(result.a, null); // Overridden to null
      assert.strictEqual(result.b, 3);
    });
    
    it('should allow undefined to override existing values', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { a: undefined, b: 3 };
      
      const result = mergeConfigs(config1, config2, { deepNullOverride: true });
      
      assert.strictEqual(result.a, undefined); // Overridden to undefined
      assert.strictEqual(result.b, 3);
    });
    
    it('should handle nested null overrides', () => {
      const config1 = { nested: { a: 1, b: 2 } };
      const config2 = { nested: { a: null, c: 3 } };
      
      const result = mergeConfigs(config1, config2, { deepNullOverride: true });
      
      assert.strictEqual(result.nested.a, null); // Overridden to null
      assert.strictEqual(result.nested.b, 2);
      assert.strictEqual(result.nested.c, 3);
    });
    
    it('should allow null to override entire object', () => {
      const config1 = { obj: { a: 1, b: 2 } };
      const config2 = { obj: null };
      
      const result = mergeConfigs(config1, config2, { deepNullOverride: true });
      
      assert.strictEqual(result.obj, null); // Overridden to null
    });
  });
  
  describe('Null/undefined configs', () => {
    it('should filter out null configs', () => {
      const config1 = { a: 1 };
      const config2 = null;
      const config3 = { b: 2 };
      
      const result = mergeConfigs(config1, config2, config3);
      
      assert.deepStrictEqual(result, { a: 1, b: 2 });
    });
    
    it('should filter out undefined configs', () => {
      const config1 = { a: 1 };
      const config2 = undefined;
      const config3 = { b: 2 };
      
      const result = mergeConfigs(config1, config2, config3);
      
      assert.deepStrictEqual(result, { a: 1, b: 2 });
    });
    
    it('should handle all null/undefined configs', () => {
      const result = mergeConfigs(null, undefined, null);
      
      assert.deepStrictEqual(result, {});
    });
  });
  
  describe('Special values', () => {
    it('should handle zero values', () => {
      const config1 = { a: 1, b: 5 };
      const config2 = { a: 0, b: 10 };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, 0); // Zero should override
      assert.strictEqual(result.b, 10);
    });
    
    it('should handle false values', () => {
      const config1 = { a: true, b: false };
      const config2 = { a: false, b: true };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, false);
      assert.strictEqual(result.b, true);
    });
    
    it('should handle empty strings', () => {
      const config1 = { a: 'hello', b: 'world' };
      const config2 = { a: '', b: '!' };
      
      const result = mergeConfigs(config1, config2);
      
      assert.strictEqual(result.a, ''); // Empty string should override
      assert.strictEqual(result.b, '!');
    });
    
    it('should handle empty arrays', () => {
      const config1 = { a: [1, 2, 3] };
      const config2 = { a: [] };
      
      const result = mergeConfigs(config1, config2);
      
      assert.deepStrictEqual(result.a, []); // Empty array should override
    });
    
    it('should handle empty objects', () => {
      const config1 = { a: { x: 1, y: 2 } };
      const config2 = { a: {} };
      
      const result = mergeConfigs(config1, config2);
      
      // Deep merge keeps non-overlapping keys from config1
      assert.deepStrictEqual(result.a, { x: 1, y: 2 });
    });
  });
});
