/**
 * CLI commands implementation
 */

import * as path from 'path';
import chalk from 'chalk';
import ora from 'ora';
import { YamlParser } from '../parser';
import { TypeScriptGenerator } from '../generator';
import { TypeScriptCompiler } from '../compiler';
import { K6Runner } from '../runner';

export class Yak6Commands {
  public parser: YamlParser;
  private generator: TypeScriptGenerator;
  private compiler: TypeScriptCompiler;
  private runner: K6Runner;

  constructor() {
    this.parser = new YamlParser();
    this.generator = new TypeScriptGenerator();
    this.compiler = new TypeScriptCompiler();
    this.runner = new K6Runner();
  }

  /**
   * Run command: parse YAML, generate TS, compile JS, and execute k6
   */
  async run(yamlPath: string, options: {
    output?: string;
    vus?: number;
    duration?: string;
    iterations?: number;
    dryRun?: boolean;
    verbose?: boolean;
  } = {}): Promise<void> {
    const spinner = ora('Starting yak6 test execution').start();
    
    try {
      // Step 1: Parse YAML
      spinner.text = 'Parsing YAML configuration';
      const config = await this.parser.parseFile(yamlPath);
      
      if (options.verbose) {
        console.log(chalk.green('✓ YAML parsed successfully'));
        console.log(chalk.gray(`  Scenarios: ${config.scenarios.length}`));
        console.log(chalk.gray(`  VUs: ${config.config.vus || 'not specified'}`));
        console.log(chalk.gray(`  Duration: ${config.config.duration || 'not specified'}`));
      }

      // Step 2: Generate TypeScript
      spinner.text = 'Generating TypeScript code';
      const tsPath = options.output 
        ? path.join(path.dirname(options.output), 'generated.ts')
        : 'generated/test.ts';
      
      await this.generator.generateFile(config, tsPath);
      
      if (options.verbose) {
        console.log(chalk.green('✓ TypeScript generated'));
        console.log(chalk.gray(`  Output: ${tsPath}`));
      }

      // Step 3: Compile to JavaScript
      spinner.text = 'Compiling TypeScript to JavaScript';
      const jsPath = options.output || 'dist/test.js';
      await this.compiler.compileFile(tsPath, jsPath);
      
      // Validate k6 compatibility
      await this.compiler.validateK6Compatibility(jsPath);
      
      if (options.verbose) {
        console.log(chalk.green('✓ JavaScript compiled'));
        console.log(chalk.gray(`  Output: ${jsPath}`));
      }

      // Step 4: Check k6 installation
      spinner.text = 'Checking k6 installation';
      const k6Available = await this.runner.checkK6Installation();
      if (!k6Available) {
        spinner.fail('k6 is not installed or not available in PATH');
        console.log(chalk.red('Please install k6: https://k6.io/docs/getting-started/installation/'));
        return;
      }

      const k6Version = await this.runner.getK6Version();
      if (options.verbose && k6Version) {
        console.log(chalk.green('✓ k6 found'));
        console.log(chalk.gray(`  Version: ${k6Version}`));
      }

      // Step 5: Run k6 test
      if (options.dryRun) {
        spinner.text = 'Running k6 dry run';
        const result = await this.runner.dryRun(jsPath);
        spinner.succeed('k6 dry run completed');
        this.displayResult(result, options.verbose);
      } else {
        spinner.text = 'Executing k6 test';
        const result = await this.runK6Test(jsPath, options);
        spinner.succeed('k6 test completed');
        this.displayResult(result, options.verbose);
      }

    } catch (error) {
      spinner.fail('Test execution failed');
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
      process.exit(1);
    }
  }

  /**
   * Compile command: only generate and compile, without running
   */
  async compile(yamlPath: string, options: {
    output?: string;
    verbose?: boolean;
  } = {}): Promise<void> {
    const spinner = ora('Compiling YAML to JavaScript').start();
    
    try {
      // Step 1: Parse YAML
      spinner.text = 'Parsing YAML configuration';
      const config = await this.parser.parseFile(yamlPath);
      
      if (options.verbose) {
        console.log(chalk.green('✓ YAML parsed successfully'));
      }

      // Step 2: Generate TypeScript
      spinner.text = 'Generating TypeScript code';
      const tsPath = options.output 
        ? path.join(path.dirname(options.output), 'generated.ts')
        : 'generated/test.ts';
      
      await this.generator.generateFile(config, tsPath);
      
      if (options.verbose) {
        console.log(chalk.green('✓ TypeScript generated'));
        console.log(chalk.gray(`  Output: ${tsPath}`));
      }

      // Step 3: Compile to JavaScript
      spinner.text = 'Compiling TypeScript to JavaScript';
      const jsPath = options.output || 'dist/test.js';
      await this.compiler.compileFile(tsPath, jsPath);
      
      // Validate k6 compatibility
      await this.compiler.validateK6Compatibility(jsPath);
      
      spinner.succeed('Compilation completed successfully');
      
      if (options.verbose) {
        console.log(chalk.green('✓ JavaScript compiled'));
        console.log(chalk.gray(`  Output: ${jsPath}`));
        console.log(chalk.gray(`  TypeScript: ${tsPath}`));
      }

    } catch (error) {
      spinner.fail('Compilation failed');
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
      process.exit(1);
    }
  }

  /**
   * Run k6 test with specific options
   */
  private async runK6Test(jsPath: string, options: any): Promise<any> {
    const additionalArgs: string[] = [];

    if (options.vus !== undefined) {
      additionalArgs.push(`--vus=${options.vus}`);
    }
    if (options.duration !== undefined) {
      additionalArgs.push(`--duration=${options.duration}`);
    }
    if (options.iterations !== undefined) {
      additionalArgs.push(`--iterations=${options.iterations}`);
    }

    return this.runner.runTest(jsPath, additionalArgs);
  }

  /**
   * Validate YAML configuration
   */
  async validate(yamlPath: string, options: { verbose?: boolean } = {}): Promise<void> {
    const spinner = ora('Validating YAML configuration').start();
    
    try {
      const config = await this.parser.parseFile(yamlPath);
      spinner.succeed('YAML configuration is valid');
      
      if (options.verbose) {
        console.log(chalk.green('✓ Configuration validated successfully'));
        console.log(chalk.gray(`  Scenarios: ${config.scenarios.length}`));
        console.log(chalk.gray(`  VUs: ${config.config.vus || 'not specified'}`));
        console.log(chalk.gray(`  Duration: ${config.config.duration || 'not specified'}`));
        console.log(chalk.gray(`  Iterations: ${config.config.iterations || 'not specified'}`));
      }
    } catch (error) {
      spinner.fail('YAML validation failed');
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`));
      process.exit(1);
    }
  }

  /**
   * Display k6 test results
   */
  private displayResult(result: any, verbose: boolean = false): void {
    if (result.success) {
      console.log(chalk.green('✓ Test completed successfully'));
    } else {
      console.log(chalk.red('✗ Test failed'));
      console.log(chalk.red(`Exit code: ${result.exitCode}`));
    }

    if (result.duration) {
      console.log(chalk.gray(`Duration: ${(result.duration / 1000).toFixed(2)}s`));
    }

    if (verbose && result.stdout) {
      console.log(chalk.blue('\n--- k6 Output ---'));
      console.log(result.stdout);
    }

    if (result.stderr) {
      console.log(chalk.yellow('\n--- k6 Errors ---'));
      console.log(result.stderr);
    }

    if (result.summary && verbose) {
      console.log(chalk.blue('\n--- Test Summary ---'));
      console.log(JSON.stringify(result.summary, null, 2));
    }
  }
}
