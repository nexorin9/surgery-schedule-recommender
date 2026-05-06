# Surgery Schedule Recommender

## Project Overview

Surgery Schedule Recommender — input surgical requests and resource constraints, output "optimal next available operating room + time slot" recommendations.

Core Modules:
- **HIS Data Adapter**: Read surgical request data from Hospital Information System
- **Constraint Graph Modeling Engine**: Model surgical requests and resource constraints as graph structures
- **Backtracking Search Recommendation Engine**: Use backtracking search algorithm to find optimal available operating room + time slot
- **Gantt Chart Visualization**: ASCII/text output for operating room scheduling Gantt charts
- **CLI/API Interface**: Command-line tool and REST API interaction methods

## Features

- View surgical request list
- Get operating room recommendations
- View operating room daily status
- Batch recommendations
- Gantt chart visualization
- Conflict detection
- CLI and API interaction methods

## Tech Stack

- **Runtime**: Node.js / TypeScript
- **Database**: SQLite (better-sqlite3)
- **CLI**: Chalk (colored output), Figlet (ASCII art)
- **API**: Express + Cors
- **Testing**: Jest + ts-jest

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
