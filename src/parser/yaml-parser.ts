/**
 * YAML parser module for yak6 configuration files
 */

import * as yaml from 'js-yaml';
import * as fs from 'fs/promises';
import * as path from 'path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { Yak6Config, ParsedConfig } from '../types';

// JSON Schema for YAML validation
const yamlSchema = {
  type: 'object',
  required: ['config', 'scenarios'],
  properties: {
    config: {
      type: 'object',
      required: [],
      properties: {
        vus: { type: 'number', minimum: 1 },
        duration: { type: 'string' },
        iterations: { type: 'number', minimum: 1 },
        maxDuration: { type: 'string' },
        thresholds: {
          type: 'object',
          additionalProperties: {
            type: 'array',
            items: { type: 'string' }
          }
        },
        stages: {
          type: 'array',
          items: {
            type: 'object',
            required: ['duration', 'target'],
            properties: {
              duration: { type: 'string' },
              target: { type: 'number' },
              name: { type: 'string' }
            }
          }
        },
        tags: {
          type: 'object',
          additionalProperties: { type: 'string' }
        },
        env: {
          type: 'object',
          additionalProperties: { type: 'string' }
        }
      }
    },
    scenarios: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['name', 'method', 'url'],
        properties: {
          name: { type: 'string' },
          method: {
            type: 'string',
            enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS']
          },
          url: { type: 'string', format: 'uri' },
          headers: {
            type: 'object',
            additionalProperties: { type: 'string' }
          },
          body: {},
          params: {
            type: 'object',
            additionalProperties: { oneOf: [{ type: 'string' }, { type: 'number' }] }
          },
          sleep: { oneOf: [{ type: 'number' }, { type: 'string' }] },
          weight: { type: 'number', minimum: 1 },
          tags: {
            type: 'object',
            additionalProperties: { type: 'string' }
          }
        }
      }
    }
  }
};

export class YamlParser {
  private ajv: Ajv;

  constructor() {
    this.ajv = new Ajv({ allErrors: true });
    addFormats(this.ajv);
  }

  /**
   * Parse a YAML file and validate its structure
   */
  async parseFile(filePath: string): Promise<ParsedConfig> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return this.parseContent(content, filePath);
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to read YAML file ${filePath}: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Parse YAML content string and validate its structure
   */
  parseContent(content: string, sourcePath?: string): ParsedConfig {
    try {
      const raw = yaml.load(content);
      
      if (!raw || typeof raw !== 'object') {
        throw new Error('YAML content must be an object');
      }

      // Validate against schema
      const validate = this.ajv.compile(yamlSchema);
      const valid = validate(raw);
      
      if (!valid) {
        const errors = validate.errors?.map(err => 
          `${err.instancePath || 'root'}: ${err.message}`
        ).join('\n') || 'Unknown validation error';
        throw new Error(`YAML validation failed:\n${errors}`);
      }

      const config = raw as unknown as Yak6Config;

      // Additional validation
      this.validateConfig(config);

      return {
        config: config.config,
        scenarios: config.scenarios,
        raw
      };
    } catch (error) {
      if (error instanceof yaml.YAMLException) {
        throw new Error(`YAML parsing error: ${error.message}`);
      }
      if (error instanceof Error) {
        throw new Error(`Failed to parse YAML${sourcePath ? ` from ${sourcePath}` : ''}: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Additional validation logic
   */
  private validateConfig(config: Yak6Config): void {
    // Validate that at least one of vus, iterations, or stages is provided
    const hasVus = config.config.vus !== undefined;
    const hasIterations = config.config.iterations !== undefined;
    const hasStages = config.config.stages && config.config.stages.length > 0;

    if (!hasVus && !hasIterations && !hasStages) {
      throw new Error('Config must specify at least one of: vus, iterations, or stages');
    }

    // Validate scenarios
    if (config.scenarios.length === 0) {
      throw new Error('At least one scenario is required');
    }

    // Validate scenario URLs
    for (const scenario of config.scenarios) {
      try {
        new URL(scenario.url);
      } catch {
        throw new Error(`Invalid URL in scenario '${scenario.name}': ${scenario.url}`);
      }
    }

    // Validate sleep values
    for (const scenario of config.scenarios) {
      if (scenario.sleep !== undefined) {
        if (typeof scenario.sleep === 'string') {
          const sleepMatch = scenario.sleep.match(/^(\d+(?:\.\d+)?)(s|ms)?$/);
          if (!sleepMatch) {
            throw new Error(`Invalid sleep format in scenario '${scenario.name}': ${scenario.sleep}`);
          }
        } else if (typeof scenario.sleep === 'number' && scenario.sleep < 0) {
          throw new Error(`Sleep value must be non-negative in scenario '${scenario.name}': ${scenario.sleep}`);
        }
      }
    }
  }

  /**
   * Check if a file exists and is readable
   */
  async validateFile(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }
}
