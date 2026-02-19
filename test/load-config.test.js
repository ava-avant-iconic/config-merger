/**
 * Tests for loadConfig function (multi-source loading)
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { writeFileSync, unlinkSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from '../src/index.js';

describe('loadConfig - Multi-source loading', () => {
  const tempDir = '/tmp/config-merger-load-test';
  
  before(() => {
    mkdirSync(tempDir, { recursive: true });
  });
  
  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });
  
  describe('Base config', () => {
    it('should load base config', () => {
      const base = { a: 1, b: 2 };
      const result = loadConfig({ base });
      
      assert.deepStrictEqual(result, base);
    });
    
    it('should merge base with file configs', () => {
      const base = { a: 1, b: 2 };
      const fileConfig = { b: 20, c: 3 };
      
      writeFileSync(join(tempDir, 'override.json'), JSON.stringify(fileConfig));
      
      const result = loadConfig({ base, files: [join(tempDir, 'override.json')] });
      
      assert.strictEqual(result.a, 1);
      assert.strictEqual(result.b, 20);
      assert.strictEqual(result.c, 3);
    });
  });
  
  describe('File sources', () => {
    it('should load single file', () => {
      const config = { x: 10, y: 20 };
      writeFileSync(join(tempDir, 'single.json'), JSON.stringify(config));
      
      const result = loadConfig({ files: [join(tempDir, 'single.json')] });
      
      assert.deepStrictEqual(result, config);
    });
    
    it('should load and merge multiple files with precedence', () => {
      const config1 = { a: 1, b: 2, c: 3 };
      const config2 = { b: 20, d: 4 };
      const config3 = { c: 30, e: 5 };
      
      writeFileSync(join(tempDir, 'f1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'f2.json'), JSON.stringify(config2));
      writeFileSync(join(tempDir, 'f3.json'), JSON.stringify(config3));
      
      const result = loadConfig({ 
        files: [
          join(tempDir, 'f1.json'),
          join(tempDir, 'f2.json'),
          join(tempDir, 'f3.json')
        ]
      });
      
      assert.strictEqual(result.a, 1);
      assert.strictEqual(result.b, 20);
      assert.strictEqual(result.c, 30);
      assert.strictEqual(result.d, 4);
      assert.strictEqual(result.e, 5);
    });
    
    it('should ignore missing files in non-strict mode', () => {
      const config1 = { a: 1 };
      writeFileSync(join(tempDir, 'exists.json'), JSON.stringify(config1));
      
      const result = loadConfig({ 
        files: [
          join(tempDir, 'exists.json'),
          join(tempDir, 'missing.json')
        ]
      });
      
      assert.strictEqual(result.a, 1);
    });
    
    it('should throw on missing files in strict mode', () => {
      assert.throws(() => {
        loadConfig(
          { files: [join(tempDir, 'missing.json')] },
          { strictFileLoading: true }
        );
      }, /Failed to load config file.*missing\.json/);
    });
  });
  
  describe('Environment variables', () => {
    it('should load env vars with prefix', () => {
      // Set test env vars
      process.env.APP_SERVER_HOST = 'localhost';
      process.env.APP_SERVER_PORT = '3000';
      process.env.APP_DEBUG = 'true';
      
      const result = loadConfig({
        env: { prefix: 'APP_' }
      });
      
      assert.strictEqual(result.server.host, 'localhost');
      assert.strictEqual(result.server.port, '3000');
      assert.strictEqual(result.debug, 'true');
      
      // Cleanup
      delete process.env.APP_SERVER_HOST;
      delete process.env.APP_SERVER_PORT;
      delete process.env.APP_DEBUG;
    });
    
    it('should convert env var names to lowercase with dots', () => {
      process.env.APP_DB_HOST = 'dbhost';
      process.env.APP_DB_PORT = '5432';
      
      const result = loadConfig({
        env: { prefix: 'APP_' }
      });
      
      assert.strictEqual(result.db.host, 'dbhost');
      assert.strictEqual(result.db.port, '5432');
      
      delete process.env.APP_DB_HOST;
      delete process.env.APP_DB_PORT;
    });
    
    it('should load specific env keys without prefix', () => {
      process.env.NODE_ENV = 'production';
      process.env.PORT = '8080';
      
      const result = loadConfig({
        env: { 
          prefix: '',
          keys: ['NODE_ENV', 'PORT']
        }
      });
      
      assert.strictEqual(result.NODE_ENV, 'production');
      assert.strictEqual(result.PORT, '8080');
      
      delete process.env.NODE_ENV;
      delete process.env.PORT;
    });
    
    it('should not load env vars when prefix is empty and no keys specified', () => {
      process.env.SOME_VAR = 'value';
      
      const result = loadConfig({
        env: { prefix: '' }
      });
      
      assert.strictEqual('SOME_VAR' in result, false);
      
      delete process.env.SOME_VAR;
    });
  });
  
  describe('CLI arguments', () => {
    it('should flatten and merge CLI arguments', () => {
      const cliArgs = {
        server: { host: 'clihost', port: 9000 },
        debug: true
      };
      
      const result = loadConfig({ cli: cliArgs });
      
      assert.strictEqual(result['server.host'], 'clihost');
      assert.strictEqual(result['server.port'], 9000);
      assert.strictEqual(result.debug, true);
    });
    
    it('should merge CLI args with highest precedence', () => {
      const base = { port: 3000, debug: false };
      const fileConfig = { port: 8080 };
      const cliArgs = { port: 9000 };
      
      writeFileSync(join(tempDir, 'base.json'), JSON.stringify(fileConfig));
      
      const result = loadConfig({
        base,
        files: [join(tempDir, 'base.json')],
        cli: cliArgs
      });
      
      assert.strictEqual(result.port, 9000); // CLI wins
      assert.strictEqual(result.debug, false);
    });
  });
  
  describe('Combined sources', () => {
    it('should merge all sources with correct precedence', () => {
      // Setup env vars
      process.env.APP_PORT = '4000';
      
      // Setup file
      const fileConfig = {
        port: 8080,
        database: { name: 'fromfile' }
      };
      writeFileSync(join(tempDir, 'combined.json'), JSON.stringify(fileConfig));
      
      // Setup CLI args
      const cliArgs = { debug: true };
      
      const result = loadConfig({
        base: { name: 'app', port: 3000 },
        files: [join(tempDir, 'combined.json')],
        env: { prefix: 'APP_' },
        cli: cliArgs
      });
      
      assert.strictEqual(result.name, 'app'); // From base
      assert.strictEqual(result.port, '4000'); // From env (overrides base and file) - env vars are strings
      assert.strictEqual(result.database.name, 'fromfile'); // From file
      assert.strictEqual(result.debug, true); // From CLI
      
      delete process.env.APP_PORT;
    });
    
    it('should respect array strategy across all sources', () => {
      const base = { items: [1, 2] };
      const fileConfig = { items: [3, 4] };

      writeFileSync(join(tempDir, 'arraytest.json'), JSON.stringify(fileConfig));

      const result = loadConfig(
        { base, files: [join(tempDir, 'arraytest.json')] },
        { arrayStrategy: 'merge' }
      );

      // MERGE strategy: source [3, 4] replaces first 2 elements of target [1, 2]
      // Since source.length === target.length, no elements are appended
      assert.deepStrictEqual(result.items, [3, 4]);
    });
  });
  
  describe('Edge cases', () => {
    it('should handle empty sources object', () => {
      const result = loadConfig({});
      
      assert.deepStrictEqual(result, {});
    });
    
    it('should handle null/undefined in sources', () => {
      const result = loadConfig({
        base: null,
        files: undefined,
        cli: null
      });
      
      assert.deepStrictEqual(result, {});
    });
  });
});
