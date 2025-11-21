/**
 * TypeScript compiler module using esbuild for k6 compatibility
 */

import * as esbuild from 'esbuild';
import * as fs from 'fs/promises';
import * as path from 'path';
import { CompilerOptions } from '../types';

export class TypeScriptCompiler {
  private options: CompilerOptions;

  constructor(options: CompilerOptions = {}) {
    this.options = {
      minify: false,
      target: 'es2015',
      ...options
    };
  }

  /**
   * Compile TypeScript file to JavaScript using esbuild
   */
  async compileFile(inputPath: string, outputPath?: string): Promise<string> {
    const finalOutputPath = outputPath || this.options.outputPath || 'dist/test.js';
    
    // Ensure output directory exists
    const outputDir = path.dirname(finalOutputPath);
    await fs.mkdir(outputDir, { recursive: true });

    try {
      const result = await esbuild.build({
        entryPoints: [inputPath],
        bundle: true,
        outfile: finalOutputPath,
        format: 'esm',
        target: this.options.target as any,
        minify: this.options.minify,
        sourcemap: false,
        // k6 specific configurations
        platform: 'neutral',
        mainFields: ['module', 'main'],
        conditions: ['import', 'module'],
        // Ensure compatibility with k6's JavaScript engine
        define: {
          'process.env.NODE_ENV': '"production"'
        },
        // External modules that k6 provides
        external: ['k6', 'k6/*'],
        // Transform to ensure k6 compatibility
        loader: {
          '.ts': 'ts',
          '.js': 'js'
        }
      });

      if (result.errors.length > 0) {
        throw new Error(`Compilation errors:\n${result.errors.map(e => e.text).join('\n')}`);
      }

      if (result.warnings.length > 0) {
        console.warn('Compilation warnings:', result.warnings.map(w => w.text).join('\n'));
      }

      return finalOutputPath;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to compile TypeScript: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Compile TypeScript content string to JavaScript
   */
  async compileContent(content: string, outputPath?: string): Promise<string> {
    const finalOutputPath = outputPath || this.options.outputPath || 'dist/test.js';
    
    // Ensure output directory exists
    const outputDir = path.dirname(finalOutputPath);
    await fs.mkdir(outputDir, { recursive: true });

    try {
      const result = await esbuild.build({
        stdin: {
          contents: content,
          resolveDir: process.cwd(),
          sourcefile: 'input.ts'
        },
        bundle: true,
        outfile: finalOutputPath,
        format: 'esm',
        target: this.options.target as any,
        minify: this.options.minify,
        sourcemap: false,
        platform: 'neutral',
        mainFields: ['module', 'main'],
        conditions: ['import', 'module'],
        define: {
          'process.env.NODE_ENV': '"production"'
        },
        external: ['k6', 'k6/*'],
        loader: {
          '.ts': 'ts',
          '.js': 'js'
        }
      });

      if (result.errors.length > 0) {
        throw new Error(`Compilation errors:\n${result.errors.map(e => e.text).join('\n')}`);
      }

      if (result.warnings.length > 0) {
        console.warn('Compilation warnings:', result.warnings.map(w => w.text).join('\n'));
      }

      return finalOutputPath;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to compile TypeScript content: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Validate that the compiled JavaScript is k6-compatible
   */
  async validateK6Compatibility(jsPath: string): Promise<boolean> {
    try {
      const content = await fs.readFile(jsPath, 'utf-8');
      
      // Basic checks for k6 compatibility
      const hasK6Imports = content.includes('k6/');
      const hasExportDefault = content.includes('export default function') || content.includes('export {') && content.includes('default');
      const hasOptions = content.includes('export let options') || content.includes('var options');
      
      if (!hasK6Imports) {
        throw new Error('Compiled code does not import k6 modules');
      }
      
      if (!hasExportDefault) {
        throw new Error('Compiled code does not export a default function');
      }
      
      if (!hasOptions) {
        throw new Error('Compiled code does not export options');
      }

      // Check for ES6+ features that might not be supported
      const unsupportedFeatures = [
        /async\s+function/,
        /await\s+/,
        /const\s+\{.*\}\s*=/,
        /let\s+\{.*\}\s*=/,
        /\.\.\.\w+/,
        /`[^`]*\$\{/,
        /class\s+\w+/
      ];

      for (const pattern of unsupportedFeatures) {
        if (pattern.test(content)) {
          console.warn(`Warning: Potentially unsupported ES6+ feature detected: ${pattern}`);
        }
      }

      return true;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`k6 compatibility validation failed: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Clean up generated files
   */
  async cleanup(outputPath: string): Promise<void> {
    try {
      await fs.unlink(outputPath);
    } catch (error) {
      // File might not exist, ignore error
    }
  }
}
