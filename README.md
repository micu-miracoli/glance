# glance

A mod for Claude Code that keeps your usage limits in view, so you do not have to
run a command to check them.

```
5-hour ████░░░░░░ 42% resets in 2h 10m   Week ██░░░░░░░░ 18% resets in 3d 4h
```

## What it does

- **Usage above the prompt.** Your 5-hour and weekly limits, with the time until
  each resets. The bars turn orange at 75% and red at 90%. In a narrow window the
  row gets shorter.
- **Early warnings.** One short message when a limit passes 75%, and one at 90%.
- **Done notifications.** A notification when a task that took over 2 minutes ends,
  with a sound on a Mac.
- **A clearer spinner.** It says what is happening, such as Thinking or Writing.
- **Two color themes.** Lagoon (light) and Lagoon (dark), in teal and blue. Their
  colors also show exactly in terminals with 256 colors.

## Install

In a terminal session of Claude Code:

```
/plugin install glance --marketplace micu-miracoli/glance
```

Answer `y` to add the marketplace, then choose a scope. The user scope turns it on
in all your sessions.

Or from a shell:

```
claude plugin install glance --marketplace micu-miracoli/glance
```

In the desktop app, click + next to the prompt box, then Plugins, then Add
marketplace with `micu-miracoli/glance`, then Add plugin.

## Use

- `/glance` hides or shows the usage row. Your choice is remembered.
- `/glance sound` turns the done sound off or on.
- `/theme` lists the two Lagoon themes. A theme cannot change the background of the
  terminal window, so pick the one that suits it.

## Good to know

- The limits come from Claude Code itself, and show up after its first reply. They
  exist only on a subscription, so with an API key the row stays empty.
- Notifications use the channel set in Claude Code. If your terminal has none, as
  with Apple's Terminal, the mod asks macOS to show one through `osascript`. If you
  hear the sound but see nothing, macOS has not given Script Editor permission yet.
  Open Script Editor, run `display notification "Hello"`, and click Allow.
- The mod sends no data anywhere. It stores two values: whether the row is
  hidden and whether the sound is off.

This is an independent project, not made or endorsed by Anthropic.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
