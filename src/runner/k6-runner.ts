/**
 * k6 runner module for executing compiled JavaScript tests
 */

import execa from 'execa';
import * as fs from 'fs/promises';
import * as path from 'path';
import { RunnerOptions } from '../types';

export interface K6Result {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  duration?: number;
  summary?: any;
}

export class K6Runner {
  private options: RunnerOptions;

  constructor(options: RunnerOptions = {}) {
    this.options = {
      k6Path: 'k6',
      k6Args: [],
      timeout: 300000, // 5 minutes default
      ...options
    };
  }

  /**
   * Run k6 test from JavaScript file
   */
  async runTest(jsPath: string, additionalArgs: string[] = []): Promise<K6Result> {
    const startTime = Date.now();
    
    try {
      // Validate that the file exists
      await fs.access(jsPath, fs.constants.R_OK);
      
      // Prepare k6 command
      const args = [
        'run',
        ...this.options.k6Args!,
        ...additionalArgs,
        jsPath
      ];

      // Execute k6 command
      const result = await execa(this.options.k6Path!, args, {
        timeout: this.options.timeout,
        stdio: 'pipe'
      });

      const duration = Date.now() - startTime;

      return {
        success: result.exitCode === 0,
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr,
        duration,
        summary: this.parseSummary(result.stdout)
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      
      if (error instanceof Error) {
        // Handle execa errors
        if ('exitCode' in error) {
          return {
            success: false,
            exitCode: (error as any).exitCode || 1,
            stdout: (error as any).stdout || '',
            stderr: (error as any).stderr || error.message,
            duration
          };
        }
        
        return {
          success: false,
          exitCode: 1,
          stdout: '',
          stderr: error.message,
          duration
        };
      }
      
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: 'Unknown error occurred',
        duration
      };
    }
  }

  /**
   * Check if k6 is installed and available
   */
  async checkK6Installation(): Promise<boolean> {
    try {
      const result = await execa(this.options.k6Path!, ['version'], {
        timeout: 10000
      });
      return result.exitCode === 0;
    } catch {
      return false;
    }
  }

  /**
   * Get k6 version information
   */
  async getK6Version(): Promise<string | null> {
    try {
      const result = await execa(this.options.k6Path!, ['version'], {
        timeout: 10000
      });
      return result.stdout.trim();
    } catch {
      return null;
    }
  }

  /**
   * Parse k6 summary from stdout
   */
  private parseSummary(stdout: string): any {
    try {
      // Look for JSON summary in the output
      const lines = stdout.split('\n');
      let summaryStart = -1;
      let summaryEnd = -1;
      
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('{') && lines[i].includes('"summary"')) {
          summaryStart = i;
        }
        if (summaryStart !== -1 && lines[i].includes('}') && lines[i].includes('}')) {
          summaryEnd = i;
          break;
        }
      }
      
      if (summaryStart !== -1 && summaryEnd !== -1) {
        const summaryLines = lines.slice(summaryStart, summaryEnd + 1);
        const summaryText = summaryLines.join('\n');
        return JSON.parse(summaryText);
      }
      
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Run k6 with dry run (validation only)
   */
  async dryRun(jsPath: string): Promise<K6Result> {
    // k6 doesn't have a dry-run flag, so we'll just validate the file exists and is readable
    try {
      await fs.access(jsPath, fs.constants.R_OK);
      const content = await fs.readFile(jsPath, 'utf-8');
      
      // Basic validation
      if (!content.includes('k6/')) {
        return {
          success: false,
          exitCode: 1,
          stdout: '',
          stderr: 'File does not appear to be a valid k6 test',
          duration: 0
        };
      }
      
      return {
        success: true,
        exitCode: 0,
        stdout: 'k6 test file validation passed',
        stderr: '',
        duration: 0
      };
    } catch (error) {
      return {
        success: false,
        exitCode: 1,
        stdout: '',
        stderr: error instanceof Error ? error.message : 'Unknown error',
        duration: 0
      };
    }
  }

  /**
   * Run k6 with specific VU count
   */
  async runWithVUs(jsPath: string, vus: number): Promise<K6Result> {
    return this.runTest(jsPath, [`--vus=${vus}`]);
  }

  /**
   * Run k6 with specific duration
   */
  async runWithDuration(jsPath: string, duration: string): Promise<K6Result> {
    return this.runTest(jsPath, [`--duration=${duration}`]);
  }

  /**
   * Run k6 with iterations
   */
  async runWithIterations(jsPath: string, iterations: number): Promise<K6Result> {
    return this.runTest(jsPath, [`--iterations=${iterations}`]);
  }

  /**
   * Run k6 with custom output format
   */
  async runWithOutput(jsPath: string, outputFormat: string, outputFile?: string): Promise<K6Result> {
    const args = [`--out=${outputFormat}`];
    if (outputFile) {
      args.push(outputFile);
    }
    return this.runTest(jsPath, args);
  }
}
