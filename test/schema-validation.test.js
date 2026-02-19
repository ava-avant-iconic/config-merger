/**
 * Tests for schema validation
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { validateConfig } from '../src/index.js';

describe('Schema Validation', () => {
  describe('Required fields', () => {
    it('should validate config with all required fields present', () => {
      const config = {
        name: 'app',
        port: 3000,
        debug: false
      };
      
      const schema = {
        name: { required: true, type: 'string' },
        port: { required: true, type: 'number' },
        debug: { required: true, type: 'boolean' }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
      assert.strictEqual(result.errors.length, 0);
    });
    
    it('should fail when required field is missing', () => {
      const config = {
        name: 'app'
        // port is missing
      };
      
      const schema = {
        name: { required: true },
        port: { required: true }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('port')));
    });
    
    it('should fail when required field is null', () => {
      const config = {
        name: 'app',
        port: null
      };
      
      const schema = {
        name: { required: true },
        port: { required: true }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('port')));
    });
    
    it('should allow optional fields to be missing', () => {
      const config = {
        name: 'app'
      };
      
      const schema = {
        name: { required: true },
        port: { required: false } // Optional
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
  });
  
  describe('Type validation', () => {
    it('should validate correct types', () => {
      const config = {
        name: 'app',
        port: 3000,
        debug: true,
        tags: ['a', 'b'],
        meta: {}
      };
      
      const schema = {
        name: { type: 'string' },
        port: { type: 'number' },
        debug: { type: 'boolean' },
        tags: { type: 'object' }, // Array is typeof 'object'
        meta: { type: 'object' }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should fail on type mismatch', () => {
      const config = {
        name: 123, // Should be string
        port: '3000' // Should be number
      };
      
      const schema = {
        name: { type: 'string' },
        port: { type: 'number' }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('name') && e.includes('string')));
      assert.ok(result.errors.some(e => e.includes('port') && e.includes('number')));
    });
  });
  
  describe('Enum validation', () => {
    it('should validate allowed enum values', () => {
      const config = {
        environment: 'production',
        level: 'error'
      };
      
      const schema = {
        environment: { enum: ['development', 'production', 'test'] },
        level: { enum: ['debug', 'info', 'warn', 'error'] }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should fail when value not in enum', () => {
      const config = {
        environment: 'staging' // Not allowed
      };
      
      const schema = {
        environment: { enum: ['development', 'production'] }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('environment')));
    });
  });
  
  describe('Range validation', () => {
    it('should validate number within range', () => {
      const config = {
        port: 3000,
        timeout: 30
      };
      
      const schema = {
        port: { type: 'number', min: 1024, max: 65535 },
        timeout: { type: 'number', min: 1, max: 60 }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should fail when number below min', () => {
      const config = {
        port: 80 // Below 1024
      };
      
      const schema = {
        port: { type: 'number', min: 1024, max: 65535 }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('port') && e.includes('>= 1024')));
    });
    
    it('should fail when number above max', () => {
      const config = {
        port: 70000 // Above 65535
      };
      
      const schema = {
        port: { type: 'number', min: 1024, max: 65535 }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('port') && e.includes('<= 65535')));
    });
    
    it('should validate min only', () => {
      const config = {
        retries: 5
      };
      
      const schema = {
        retries: { type: 'number', min: 0 }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should validate max only', () => {
      const config = {
        workers: 4
      };
      
      const schema = {
        workers: { type: 'number', max: 8 }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
  });
  
  describe('Pattern validation', () => {
    it('should validate string matching pattern', () => {
      const config = {
        email: 'user@example.com',
        url: 'https://example.com'
      };
      
      const schema = {
        email: { type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
        url: { type: 'string', pattern: /^https?:\/\/.+/ }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should fail when pattern does not match', () => {
      const config = {
        email: 'not-an-email'
      };
      
      const schema = {
        email: { type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('email') && e.includes('pattern')));
    });
  });
  
  describe('Nested object validation', () => {
    it('should validate nested objects', () => {
      const config = {
        database: {
          host: 'localhost',
          port: 5432,
          credentials: {
            username: 'user'
          }
        }
      };
      
      const schema = {
        database: {
          required: true,
          properties: {
            host: { required: true, type: 'string' },
            port: { required: true, type: 'number' },
            credentials: {
              properties: {
                username: { required: true, type: 'string' }
              }
            }
          }
        }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should fail on nested validation errors', () => {
      const config = {
        database: {
          host: 'localhost',
          port: 'not-a-number' // Should be number
        }
      };
      
      const schema = {
        database: {
          properties: {
            host: { required: true },
            port: { required: true, type: 'number' }
          }
        }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.ok(result.errors.some(e => e.includes('database.port')));
    });
    
    it('should report multiple errors', () => {
      const config = {
        name: 123,
        port: 'abc',
        debug: 'yes'
      };
      
      const schema = {
        name: { required: true, type: 'string' },
        port: { required: true, type: 'number' },
        debug: { required: true, type: 'boolean' }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
      assert.strictEqual(result.errors.length, 3);
    });
  });
  
  describe('Edge cases', () => {
    it('should handle empty schema', () => {
      const config = { a: 1, b: 2 };
      const schema = {};
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, true);
    });
    
    it('should handle empty config with required fields', () => {
      const config = {};
      const schema = {
        name: { required: true }
      };
      
      const result = validateConfig(config, schema);
      
      assert.strictEqual(result.valid, false);
    });
  });
});
