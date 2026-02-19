/**
 * Tests for config merge strategies
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mergeConfigs, ArrayStrategy } from '../src/index.js';

describe('Merge Strategies', () => {
  describe('ArrayStrategy.REPLACE', () => {
    it('should replace arrays with later config values', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [4, 5] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.REPLACE });
      
      assert.deepStrictEqual(result, { items: [4, 5] });
    });
    
    it('should replace nested arrays', () => {
      const config1 = { nested: { list: ['a', 'b'] } };
      const config2 = { nested: { list: ['c'] } };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.REPLACE });
      
      assert.deepStrictEqual(result, { nested: { list: ['c'] } });
    });
    
    it('should be the default array strategy', () => {
      const config1 = { items: [1, 2] };
      const config2 = { items: [3, 4] };
      
      const result = mergeConfigs(config1, config2);
      
      assert.deepStrictEqual(result, { items: [3, 4] });
    });
  });
  
  describe('ArrayStrategy.MERGE', () => {
    it('should merge arrays by index, keeping all from later config', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [4, 5] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE });
      
      assert.deepStrictEqual(result, { items: [4, 5, 3] });
    });
    
    it('should handle empty arrays', () => {
      const config1 = { items: [] };
      const config2 = { items: [1, 2, 3] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE });
      
      assert.deepStrictEqual(result, { items: [1, 2, 3] });
    });
    
    it('should merge nested arrays', () => {
      const config1 = { data: { values: [1, 2] } };
      const config2 = { data: { values: [3] } };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE });
      
      assert.deepStrictEqual(result, { data: { values: [3, 2] } });
    });
  });
  
  describe('ArrayStrategy.MERGE_UNIQUE', () => {
    it('should merge arrays and deduplicate values', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [2, 3, 4] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE_UNIQUE });
      
      assert.deepStrictEqual(result, { items: [1, 2, 3, 4] });
    });
    
    it('should handle strings correctly', () => {
      const config1 = { tags: ['node', 'js'] };
      const config2 = { tags: ['js', 'typescript'] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE_UNIQUE });
      
      assert.deepStrictEqual(result, { tags: ['node', 'js', 'typescript'] });
    });
    
    it('should maintain order from first config then unique additions', () => {
      const config1 = { items: ['b', 'a'] };
      const config2 = { items: ['c', 'a', 'd'] };
      
      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE_UNIQUE });
      
      assert.deepStrictEqual(result, { items: ['b', 'a', 'c', 'd'] });
    });
  });
  
  describe('Mixed array strategies across configs', () => {
    it('should apply same strategy to all array merges', () => {
      const config1 = {
        list1: [1, 2],
        list2: ['a', 'b']
      };
      const config2 = {
        list1: [3, 4],
        list2: ['c']
      };

      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE });

      assert.deepStrictEqual(result, {
        list1: [3, 4], // source is [3, 4], target is [1, 2], no extra to append
        list2: ['c', 'b'] // source is ['c'], target is ['a', 'b'], append target[1]
      });
    });

    it('should append target values beyond source length with MERGE', () => {
      const config1 = { items: [1, 2, 3, 4, 5] };
      const config2 = { items: [10, 20] };

      const result = mergeConfigs(config1, config2, { arrayStrategy: ArrayStrategy.MERGE });

      // source: [10, 20], target: [1, 2, 3, 4, 5]
      // result: [10, 20, 3, 4, 5]
      assert.deepStrictEqual(result, { items: [10, 20, 3, 4, 5] });
    });
  });
});
