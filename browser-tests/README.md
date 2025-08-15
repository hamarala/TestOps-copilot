# Browser Tests


This folder contains all browser automation tests and assets for the project, using [browser-use](https://github.com/browser-use/browser-use) **with Python**.

## Structure

- `test-cases/` — Saved/generated test case Python or YAML/JSON files for browser-use
- `results/` — Test run outputs, logs, screenshots
- `helpers/` — (Optional) Custom helper scripts
- `config/` — (Optional) browser-use config files

## How to Run Tests

1. Install browser-use for Python (see below)
2. Place your test case Python, YAML, or JSON files in `test-cases/`
3. Run a test:

```sh
browser-use run test-cases/your_test.py
```

Or run all tests:

```sh
browser-use run test-cases/*.py
```

## Install browser-use (Python)

You can install browser-use for Python in your virtual environment:

```sh
pip install browser-use
```

See [browser-use documentation](https://github.com/browser-use/browser-use) for advanced usage and configuration.
