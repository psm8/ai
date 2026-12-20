# Setup Skills and Agents for GitHub Copilot

## Skills Installation

### Cleanup (remove all installed skills)
```bash
npx skills rm --all -g
npx skills rm --all
```

### Install Skills

#### Common Global
```bash
skg vercel-labs/skills -s find-skills
skg mattpocock/skills -s caveman to-prd to-issues grill-with-docs tdd write-a-skill
```

#### Git
```bash
skl github/awesome-copilot -s github-issues
skg mattpocock/skills -s triage
skl obra/superpowers -s requesting-code-review
```

#### Solid
```bash
skg psm8/solid-skills -s ps-solid
skg b4r7x/agent-skills -s anti-slop
```

#### Kotlin
```bash
skl affaan-m/everything-claude-code --skill kotlin-coroutines-flows
skl affaan-m/everything-claude-code --skill kotlin-patterns
skl affaan-m/everything-claude-code --skill kotlin-testing
skl affaan-m/everything-claude-code --skill android-clean-architecture
skl affaan-m/everything-claude-code --skill compose-multiplatform-patterns
```

#### Dart/Flutter
```bash
skl Jeffallan/claude-skills --skill flutter-expert
```

---


#### This Repository

Skills developed in this repository:
```bash
# Global (Personal) Skills: agent-meta
skg https://github.com/psm8/ai/tree/main/skills/agent-meta -s "ps-*"
skg psm8/ai -s ps-ai-radar
skg psm8/ai -s ps-rage-driven-development
skg psm8/ai -s ps-tune-skill
skg psm8/ai -s ps-why
skg psm8/ai -s ps-anti-ai-slop-code-review  # (dependency)
skg psm8/ai -s ps-simple-short-analogy  # (dependency)
skg psm8/ai -s ps-communicate-a-decision  # (dependency)

# Global (Personal) Skills: coding
skg https://github.com/psm8/ai/tree/main/skills/coding -s "ps-*"
skg psm8/ai -s ps-anti-ai-slop-code-review
skg psm8/ai -s ps-autoloop
skg psm8/ai -s ps-backend-benchmark
skg psm8/ai -s ps-contribution-critique
skg psm8/ai -s ps-contribution-package
skg psm8/ai -s ps-github-issue-lifecycle

# Global (Personal) Skills: learning
skg https://github.com/psm8/ai/tree/main/skills/learning -s "ps-*"
skg psm8/ai -s ps-create-interactive-lesson
skg psm8/ai -s ps-expert-panel
skg psm8/ai -s ps-simple-short-analogy  # (dependency)

# Global (Personal) Skills: writing
skg https://github.com/psm8/ai/tree/main/skills/writing -s "ps-*"
skg psm8/ai -s ps-communicate-a-decision
skg psm8/ai -s ps-cv-tailor
skg psm8/ai -s ps-simple-short-analogy
skg psm8/ai -s ps-writing-in-polish

# Local (Repository) Skills

skl psm8/ai -s rs-onboarding-pages-docs
```