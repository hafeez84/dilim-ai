# Dilim AI

An AI dietitian app for Turkey: a personal calorie plan with three paces, portion
advice from a photo of the plate, a weekly Turkish menu, weekly weigh-ins and one dietitian
persona that knows each user.

Nothing is built yet. This repository holds the design, the specification, the food list and the
market research. No account, cloud service or network connection is needed to read it.

| Where | What |
|---|---|
| `design/index.html` | Open in a browser to see all 116 screens; click one to open it, and use its buttons to move between screens |
| `design/screens/` | One plain HTML file per screen. This is where the design is changed |
| `design/png/` | A picture of every screen |
| `design/screens-before-redesign/` | The 100 screens as they were before the changes that followed the competitor study (kept for reference) |
| `design/boards.json`, `design/build.py` | The list of screens and the script that checks links and rebuilds the index |
| `.specify/memory/constitution.md` | The eight rules everything must follow |
| `specs/001-ai-dietitian-app/spec.md` | What the app does and why: 13 user stories, 103 requirements |
| `specs/001-ai-dietitian-app/plan.md` | How it is built: Expo app, Supabase backend, Claude for the AI |
| `specs/001-ai-dietitian-app/research.md` | Technical decisions, checked facts, AI cost per user |
| `specs/001-ai-dietitian-app/contracts/` | The calculation rules (with a runnable check), the server functions, the dietitian agent |
| `specs/001-ai-dietitian-app/data-model.md` | Tables and access rules |
| `specs/001-ai-dietitian-app/screens.md` | Every screen mapped to its route and story |
| `specs/001-ai-dietitian-app/tasks.md` | 167 work items in build order |
| `specs/001-ai-dietitian-app/quickstart.md` | How to run and validate each story |
| `data/foods/` | The food list: 305 Turkish foods as recipes, with nutrition computed from USDA data, in Turkish, English and German |
| `research/market.md` | Competitors in Turkey, their prices, what their users complain about, and what it means for us |
| `research/top5-complaints.md` | What users of the top five apps complain about, from 1,186 reviews on both stores, and what we changed in response |
| `CLAUDE.md` | Hand-over notes: state, rules, open decisions, next steps |

Checks:

```sh
python3 design/build.py                                          # screens and links
python3 specs/001-ai-dietitian-app/contracts/rules_check.py      # every number on the screens
python3 data/foods/build_foods.py                                # the food list
python3 research/fetch_market.py charts                          # today's top charts in Turkey
```
