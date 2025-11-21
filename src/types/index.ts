/**
 * Type definitions for yak6 YAML configuration structure
 */

export interface Yak6Config {
  config: TestConfig;
  scenarios: Scenario[];
}

export interface TestConfig {
  vus?: number;
  duration?: string;
  iterations?: number;
  maxDuration?: string;
  thresholds?: Record<string, string[]>;
  stages?: Stage[];
  tags?: Record<string, string>;
  env?: Record<string, string>;
}

export interface Stage {
  duration: string;
  target: number;
  name?: string;
}

export interface Scenario {
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD' | 'OPTIONS';
  url: string;
  headers?: Record<string, string>;
  body?: any;
  params?: Record<string, string>;
  sleep?: number | string;
  weight?: number;
  tags?: Record<string, string>;
}

export interface ParsedConfig {
  config: TestConfig;
  scenarios: Scenario[];
  raw: any;
}

export interface GeneratorOptions {
  outputPath?: string;
  includeSleep?: boolean;
  defaultSleep?: number;
}

export interface CompilerOptions {
  outputPath?: string;
  minify?: boolean;
  target?: string;
}

export interface RunnerOptions {
  k6Path?: string;
  k6Args?: string[];
  timeout?: number;
}
