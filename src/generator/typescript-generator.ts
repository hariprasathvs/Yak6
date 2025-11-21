/**
 * TypeScript generator module for converting YAML config to k6-compatible TypeScript
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { ParsedConfig, GeneratorOptions, TestConfig, Scenario } from '../types';

export class TypeScriptGenerator {
  private options: GeneratorOptions;

  constructor(options: GeneratorOptions = {}) {
    this.options = {
      includeSleep: true,
      defaultSleep: 1,
      ...options
    };
  }

  /**
   * Generate TypeScript code from parsed YAML configuration
   */
  generate(config: ParsedConfig): string {
    const { config: testConfig, scenarios } = config;
    
    const imports = this.generateImports();
    const options = this.generateOptions(testConfig);
    const mainFunction = this.generateMainFunction(scenarios);
    
    return `${imports}\n\n${options}\n\n${mainFunction}`;
  }

  /**
   * Generate and save TypeScript file
   */
  async generateFile(config: ParsedConfig, outputPath?: string): Promise<string> {
    const tsCode = this.generate(config);
    const finalOutputPath = outputPath || this.options.outputPath || 'generated/test.ts';
    
    // Ensure directory exists
    const dir = path.dirname(finalOutputPath);
    await fs.mkdir(dir, { recursive: true });
    
    await fs.writeFile(finalOutputPath, tsCode, 'utf-8');
    return finalOutputPath;
  }

  /**
   * Generate k6 imports
   */
  private generateImports(): string {
    return `import http from 'k6/http';
import { check, sleep } from 'k6';`;
  }

  /**
   * Generate k6 options object
   */
  private generateOptions(testConfig: TestConfig): string {
    const options: any = {};

    // Virtual users
    if (testConfig.vus !== undefined) {
      options.vus = testConfig.vus;
    }

    // Duration
    if (testConfig.duration) {
      options.duration = testConfig.duration;
    }

    // Iterations
    if (testConfig.iterations !== undefined) {
      options.iterations = testConfig.iterations;
    }

    // Max duration
    if (testConfig.maxDuration) {
      options.maxDuration = testConfig.maxDuration;
    }

    // Thresholds
    if (testConfig.thresholds) {
      options.thresholds = testConfig.thresholds;
    }

    // Stages
    if (testConfig.stages && testConfig.stages.length > 0) {
      options.stages = testConfig.stages;
    }

    // Tags
    if (testConfig.tags) {
      options.tags = testConfig.tags;
    }

    // Environment variables
    if (testConfig.env) {
      options.env = testConfig.env;
    }

    return `export let options = ${this.formatObject(options)};`;
  }

  /**
   * Generate main test function
   */
  private generateMainFunction(scenarios: Scenario[]): string {
    const scenarioCalls = scenarios.map((scenario, index) => this.generateScenarioCall(scenario, index));
    
    return `export default function() {
${scenarioCalls.map(call => `  ${call}`).join('\n')}
${this.options.includeSleep ? `  sleep(${this.options.defaultSleep});` : ''}
}`;
  }

  /**
   * Generate individual scenario call
   */
  private generateScenarioCall(scenario: Scenario, index: number): string {
    const method = scenario.method.toLowerCase();
    const url = `'${scenario.url}'`;
    
    let options: any = {};

    // Add query parameters
    if (scenario.params && Object.keys(scenario.params).length > 0) {
      options.params = scenario.params;
    }

    // Add headers
    if (scenario.headers && Object.keys(scenario.headers).length > 0) {
      options.headers = scenario.headers;
    }

    // Add body for POST/PUT/PATCH requests
    if (scenario.body && ['post', 'put', 'patch'].includes(method)) {
      if (typeof scenario.body === 'string') {
        options.body = scenario.body;
      } else {
        options.body = JSON.stringify(scenario.body);
      }
    }

    // Generate the HTTP call
    let httpCall: string;
    if (Object.keys(options).length > 0) {
      const optionsStr = this.generateObject(options);
      httpCall = `http.${method}(${url}, ${optionsStr});`;
    } else {
      httpCall = `http.${method}(${url});`;
    }

    // Add check for GET requests
    if (scenario.method === 'GET') {
      httpCall = `let response${index} = ${httpCall.replace(';', '')};\n  check(response${index}, { 'status is 200': (r) => r.status === 200 });`;
    }

    // Add sleep if specified for this scenario
    if (scenario.sleep !== undefined) {
      const sleepValue = this.parseSleepValue(scenario.sleep);
      httpCall += `\n  sleep(${sleepValue});`;
    }

    return httpCall;
  }

  /**
   * Generate thresholds object
   */
  private generateThresholds(thresholds: Record<string, string[]>): string {
    const thresholdObj: Record<string, string[]> = {};
    for (const [key, values] of Object.entries(thresholds)) {
      thresholdObj[key] = values;
    }
    return this.formatObject(thresholdObj);
  }

  /**
   * Generate stages array
   */
  private generateStages(stages: Array<{ duration: string; target: number; name?: string }>): string {
    const stageObjects = stages.map(stage => {
      const obj: any = { duration: stage.duration, target: stage.target };
      if (stage.name) {
        obj.name = stage.name;
      }
      return this.formatObject(obj);
    });
    return `[${stageObjects.join(', ')}]`;
  }

  /**
   * Generate object literal
   */
  private generateObject(obj: Record<string, any>): string {
    return this.formatObject(obj);
  }

  /**
   * Format object to string representation
   */
  private formatObject(obj: any): string {
    if (obj === null || obj === undefined) {
      return 'null';
    }
    
    if (typeof obj === 'string') {
      return `'${obj.replace(/'/g, "\\'")}'`;
    }
    
    if (typeof obj === 'number' || typeof obj === 'boolean') {
      return String(obj);
    }
    
    if (Array.isArray(obj)) {
      return `[${obj.map(item => this.formatObject(item)).join(', ')}]`;
    }
    
    if (typeof obj === 'object') {
      const entries = Object.entries(obj).map(([key, value]) => 
        `'${key}': ${this.formatObject(value)}`
      );
      return `{ ${entries.join(', ')} }`;
    }
    
    return String(obj);
  }

  /**
   * Parse sleep value to number
   */
  private parseSleepValue(sleep: number | string): number {
    if (typeof sleep === 'number') {
      return sleep;
    }
    
    const match = sleep.match(/^(\d+(?:\.\d+)?)(s|ms)?$/);
    if (!match) {
      throw new Error(`Invalid sleep format: ${sleep}`);
    }
    
    const value = parseFloat(match[1]);
    const unit = match[2] || 's';
    
    return unit === 'ms' ? value / 1000 : value;
  }
}
