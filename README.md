# yak6

YAML-based performance testing CLI tool for k6. Write your performance tests in simple YAML format and let yak6 convert them to k6-compatible JavaScript.

## Features

- 🚀 **Simple YAML Configuration**: Define your performance tests using intuitive YAML syntax
- 🔄 **Automatic Code Generation**: Converts YAML to TypeScript and compiles to JavaScript
- ⚡ **k6 Integration**: Seamlessly executes tests using the k6 engine
- 🛠️ **TypeScript Support**: Full TypeScript compilation with k6 compatibility
- 📊 **Rich CLI Interface**: Developer-friendly commands with verbose output
- ✅ **Schema Validation**: Comprehensive YAML validation with helpful error messages

## Installation

```bash
npm install -g yak6
```

Or use locally:

```bash
npm install yak6
npx yak6 --help
```

## Quick Start

1. **Create a test configuration** (`test.yaml`):

```yaml
config:
  vus: 10
  duration: 30s
  thresholds:
    http_req_duration: ["p(95)<500"]

scenarios:
  - name: Get Homepage
    method: GET
    url: https://test.k6.io
    sleep: 1s

  - name: Post Data
    method: POST
    url: https://httpbin.org/post
    headers:
      Content-Type: application/json
    body:
      key: value
```

2. **Run the test**:

```bash
yak6 run test.yaml
```

3. **Or compile without running**:

```bash
yak6 compile test.yaml
```

## CLI Commands

### `yak6 run <yaml-file>`

Parse YAML, generate TypeScript, compile to JavaScript, and execute k6 test.

**Options:**
- `-o, --output <path>`: Output path for generated JavaScript file
- `--vus <number>`: Override virtual users count
- `--duration <duration>`: Override test duration (e.g., 30s, 5m)
- `--iterations <number>`: Override number of iterations
- `--dry-run`: Perform a dry run without executing the test
- `-v, --verbose`: Enable verbose output

**Examples:**
```bash
# Basic run
yak6 run test.yaml

# Run with custom output and verbose logging
yak6 run test.yaml -o dist/my-test.js -v

# Dry run to validate configuration
yak6 run test.yaml --dry-run

# Override VUs and duration
yak6 run test.yaml --vus 20 --duration 60s
```

### `yak6 compile <yaml-file>`

Parse YAML and compile to JavaScript without running.

**Options:**
- `-o, --output <path>`: Output path for generated JavaScript file
- `-v, --verbose`: Enable verbose output

**Examples:**
```bash
# Compile to default location
yak6 compile test.yaml

# Compile to custom location
yak6 compile test.yaml -o dist/custom-test.js
```

### `yak6 validate <yaml-file>`

Validate YAML configuration without generating code.

**Options:**
- `-v, --verbose`: Enable verbose output

**Examples:**
```bash
# Validate configuration
yak6 validate test.yaml
```

## YAML Configuration Schema

### Root Level

```yaml
config:     # Test configuration (required)
scenarios:  # Array of test scenarios (required)
```

### Config Section

```yaml
config:
  vus: 10                    # Virtual users (optional)
  duration: "30s"            # Test duration (optional)
  iterations: 1000           # Number of iterations (optional)
  maxDuration: "5m"          # Maximum test duration (optional)
  thresholds:                # Performance thresholds (optional)
    http_req_duration: ["p(95)<500"]
    http_req_failed: ["rate<0.1"]
  stages:                    # Load stages (optional)
    - duration: "10s"
      target: 5
    - duration: "20s"
      target: 10
  tags:                      # Test tags (optional)
    environment: "staging"
  env:                       # Environment variables (optional)
    API_KEY: "your-key"
```

### Scenarios Section

```yaml
scenarios:
  - name: "Scenario Name"     # Required
    method: GET               # HTTP method (required)
    url: "https://api.com"    # Target URL (required)
    headers:                  # HTTP headers (optional)
      Content-Type: "application/json"
    body:                     # Request body (optional)
      key: "value"
    params:                   # Query parameters (optional)
      limit: 10
    sleep: 1s                 # Sleep duration (optional)
    weight: 1                 # Scenario weight (optional)
    tags:                     # Scenario tags (optional)
      type: "api"
```

## Generated Code Example

For the YAML configuration above, yak6 generates:

```typescript
import http from 'k6/http';
import { check, sleep } from 'k6';

export let options = {
  vus: 10,
  duration: '30s',
  thresholds: { http_req_duration: ['p(95)<500'] }
};

export default function() {
  let response = http.get('https://test.k6.io');
  check(response, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
  
  http.post('https://httpbin.org/post', JSON.stringify({ key: 'value' }), { 
    headers: { 'Content-Type': 'application/json' } 
  });
  sleep(2);
  
  let response2 = http.get('https://httpbin.org/json', { 
    params: { limit: '10' } 
  });
  check(response2, { 'status is 200': (r) => r.status === 200 });
  sleep(1.5);
}
```

## Requirements

- Node.js 16.0.0 or higher
- k6 installed and available in PATH

## Installation of k6

### macOS
```bash
brew install k6
```

### Linux
```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6
```

### Windows
```bash
choco install k6
```

## Development

```bash
# Clone the repository
git clone <repository-url>
cd yak6

# Install dependencies
npm install

# Build the project
npm run build

# Run in development mode
npm run dev

# Test the CLI
npm start run example/test.yaml
```

## License

MIT