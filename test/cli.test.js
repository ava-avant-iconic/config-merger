/**
 * Tests for CLI interface
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { execSync } from 'node:child_process';
import { writeFileSync, unlinkSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

describe('CLI Interface', () => {
  const tempDir = '/tmp/config-merger-test';
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const cliPath = join(__dirname, '../src/cli.js');
  
  before(() => {
    // Create temp directory for test files
    mkdirSync(tempDir, { recursive: true });
  });
  
  after(() => {
    // Cleanup temp directory
    rmSync(tempDir, { recursive: true, force: true });
  });
  
  function runCLI(args) {
    try {
      const output = execSync(`node ${cliPath} ${args}`, { 
        encoding: 'utf8',
        cwd: tempDir
      });
      return { success: true, output };
    } catch (err) {
      return { 
        success: false, 
        error: err.message,
        stderr: err.stderr
      };
    }
  }
  
  describe('Basic file merging', () => {
    it('should merge two config files', () => {
      const config1 = { name: 'app', port: 3000 };
      const config2 = { port: 8080, debug: true };
      
      writeFileSync(join(tempDir, 'config1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'config2.json'), JSON.stringify(config2));
      
      const result = runCLI('config1.json config2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.strictEqual(merged.name, 'app');
      assert.strictEqual(merged.port, 8080);
      assert.strictEqual(merged.debug, true);
    });
    
    it('should merge multiple files with correct precedence', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { b: 20, c: 3 };
      const config3 = { c: 30, d: 4 };
      
      writeFileSync(join(tempDir, 'f1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'f2.json'), JSON.stringify(config2));
      writeFileSync(join(tempDir, 'f3.json'), JSON.stringify(config3));
      
      const result = runCLI('f1.json f2.json f3.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.strictEqual(merged.a, 1);
      assert.strictEqual(merged.b, 20);
      assert.strictEqual(merged.c, 30);
      assert.strictEqual(merged.d, 4);
    });
  });
  
  describe('Array strategy flags', () => {
    it('should use replace strategy by default', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [4, 5] };
      
      writeFileSync(join(tempDir, 'a1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'a2.json'), JSON.stringify(config2));
      
      const result = runCLI('a1.json a2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.deepStrictEqual(merged.items, [4, 5]);
    });
    
    it('should use merge strategy when specified', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [4, 5] };
      
      writeFileSync(join(tempDir, 'm1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'm2.json'), JSON.stringify(config2));
      
      const result = runCLI('--array-strategy merge m1.json m2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.deepStrictEqual(merged.items, [4, 5, 3]);
    });
    
    it('should use merge_unique strategy when specified', () => {
      const config1 = { items: [1, 2, 3] };
      const config2 = { items: [2, 3, 4] };
      
      writeFileSync(join(tempDir, 'u1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'u2.json'), JSON.stringify(config2));
      
      const result = runCLI('-a merge_unique u1.json u2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.deepStrictEqual(merged.items, [1, 2, 3, 4]);
    });
  });
  
  describe('Output flag', () => {
    it('should write merged config to file', () => {
      const config1 = { a: 1 };
      const config2 = { b: 2 };
      
      writeFileSync(join(tempDir, 'o1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'o2.json'), JSON.stringify(config2));
      
      const result = runCLI('--output merged.json o1.json o2.json');
      
      assert.strictEqual(result.success, true);
      assert.ok(result.output.includes('merged.json'));
      
      // Verify file was created
      const merged = JSON.parse(readFileSync(join(tempDir, 'merged.json'), 'utf8'));
      assert.deepStrictEqual(merged, { a: 1, b: 2 });
    });
    
    it('should overwrite existing output file', () => {
      const config1 = { a: 1 };
      writeFileSync(join(tempDir, 'existing.json'), JSON.stringify({ old: true }));
      writeFileSync(join(tempDir, 'n1.json'), JSON.stringify(config1));
      
      const result = runCLI('-o existing.json n1.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(readFileSync(join(tempDir, 'existing.json'), 'utf8'));
      assert.deepStrictEqual(merged, { a: 1 });
    });
  });
  
  describe('Validation flag', () => {
    it('should validate config against schema', () => {
      const config = { name: 'app', port: 3000 };
      const schema = {
        name: { required: true, type: 'string' },
        port: { required: true, type: 'number', min: 1024 }
      };
      
      writeFileSync(join(tempDir, 'valid.json'), JSON.stringify(config));
      writeFileSync(join(tempDir, 'schema.json'), JSON.stringify(schema));
      
      const result = runCLI('--validate schema.json valid.json');
      
      assert.strictEqual(result.success, true);
    });
    
    it('should fail validation with errors', () => {
      const config = { port: 80 }; // Below 1024
      const schema = {
        port: { required: true, type: 'number', min: 1024 }
      };
      
      writeFileSync(join(tempDir, 'invalid.json'), JSON.stringify(config));
      writeFileSync(join(tempDir, 'bad-schema.json'), JSON.stringify(schema));
      
      const result = runCLI('--validate bad-schema.json invalid.json');
      
      assert.strictEqual(result.success, false);
      // CLI exits with code 1 on validation failure
      assert.ok(result.error !== undefined);
    });
  });
  
  describe('Strict flag', () => {
    it('should fail on missing files in strict mode', () => {
      const result = runCLI('--strict missing.json');
      
      assert.strictEqual(result.success, false);
    });
  });
  
  describe('Help flag', () => {
    it('should display help message', () => {
      const result = runCLI('--help');
      
      assert.strictEqual(result.success, true);
      assert.ok(result.output.includes('Config Merger CLI'));
      assert.ok(result.output.includes('--help'));
      assert.ok(result.output.includes('--file'));
    });
    
    it('should display help with -h', () => {
      const result = runCLI('-h');
      
      assert.strictEqual(result.success, true);
      assert.ok(result.output.includes('Config Merger CLI'));
    });
  });
  
  describe('Deep null override flag', () => {
    it('should allow null to override when flag is set', () => {
      const config1 = { a: 1, b: 2 };
      const config2 = { a: null };
      
      writeFileSync(join(tempDir, 'd1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'd2.json'), JSON.stringify(config2));
      
      const result = runCLI('--deep-null-override d1.json d2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.strictEqual(merged.a, null);
      assert.strictEqual(merged.b, 2);
    });
  });
  
  describe('Multiple -f flags', () => {
    it('should handle multiple -f flags', () => {
      const config1 = { a: 1 };
      const config2 = { b: 2 };
      const config3 = { c: 3 };
      
      writeFileSync(join(tempDir, 'ff1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'ff2.json'), JSON.stringify(config2));
      writeFileSync(join(tempDir, 'ff3.json'), JSON.stringify(config3));
      
      const result = runCLI('-f ff1.json -f ff2.json -f ff3.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.deepStrictEqual(merged, { a: 1, b: 2, c: 3 });
    });
  });
  
  describe('Nested configs', () => {
    it('should merge deeply nested configs', () => {
      const config1 = {
        server: {
          host: 'localhost',
          port: 3000,
          ssl: { enabled: false }
        }
      };
      const config2 = {
        server: {
          port: 8080,
          ssl: { enabled: true, cert: '/path/to/cert' }
        }
      };
      
      writeFileSync(join(tempDir, 'n1.json'), JSON.stringify(config1));
      writeFileSync(join(tempDir, 'n2.json'), JSON.stringify(config2));
      
      const result = runCLI('n1.json n2.json');
      
      assert.strictEqual(result.success, true);
      const merged = JSON.parse(result.output);
      assert.strictEqual(merged.server.host, 'localhost');
      assert.strictEqual(merged.server.port, 8080);
      assert.strictEqual(merged.server.ssl.enabled, true);
      assert.strictEqual(merged.server.ssl.cert, '/path/to/cert');
    });
  });
  
  describe('Error handling', () => {
    it('should handle invalid JSON in config file', () => {
      writeFileSync(join(tempDir, 'bad.json'), '{ invalid json }');
      
      const result = runCLI('bad.json');
      
      assert.strictEqual(result.success, false);
    });
    
    it('should handle invalid JSON in schema file', () => {
      const config = { a: 1 };
      writeFileSync(join(tempDir, 'good.json'), JSON.stringify(config));
      writeFileSync(join(tempDir, 'bad-schema.json'), '{ not valid }');
      
      const result = runCLI('--validate bad-schema.json good.json');
      
      assert.strictEqual(result.success, false);
    });
  });
});
