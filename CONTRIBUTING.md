# Contributing to glance

Bug reports, ideas and pull requests are welcome.

## Report a bug

Open an issue with:

- what you did, what you expected and what happened
- the output of `claude --version`
- your terminal app and operating system
- a screenshot, if it is about how something looks

Check that a screenshot shows nothing private before you post it.

## Suggest a feature

Open an issue before you write much code, so we can agree on the idea first. The
mod should stay small and quiet: something you glance at, not something you manage.

## Work on the code

1. Fork and clone the repository.
2. Start Claude Code with your copy:

   ```
   claude --plugin-dir /path/to/glance
   ```

   It reloads when you save a file. It also writes the type declarations that your
   editor needs to `.claude-plugin/types`, which Git ignores.
3. Run the checks:

   ```
   claude plugin validate .
   claude plugin test .
   ```

| Path | What it holds |
| --- | --- |
| `hooks/register.tsx` | The mod: the usage row, warnings, notifications and spinner |
| `hooks/format.ts` | Labels, colors and durations |
| `types/index.d.ts` | The values the mod keeps while it runs |
| `themes/` | The color themes |
| `tests/` | The tests |

## Send a pull request

- Keep it to one change, and say why it is needed.
- Add or update a test when behavior changes.
- For a visual change, add a screenshot with a light and a dark background.
- In a theme, use colors of the 256-color palette: each pair of hex digits is `00`,
  `5f`, `87`, `af`, `d7` or `ff`, or the color is one of the palette's grays.
- Do not add network requests or collect data.

By contributing, you agree that your work is released under the [MIT license](LICENSE).
