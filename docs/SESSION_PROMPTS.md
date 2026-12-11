# Prompts for working on Roadfinder with Claude

Copy a prompt, fill in the part in [brackets], and send it. Claude reads `CLAUDE.md` in the
repo automatically, so these only need to say what you want. Never paste a GitHub token or
API key into a chat.

## Start a piece of work

```
Open my roadfinder repo (instructor-ship-it/roadfinder) and [describe the change or problem].
Test it on a phone-sized screen and put it live when it's working.
```

For bigger or riskier changes, ask for a pull request instead of going straight live:

```
… make the change on a branch and open a pull request so I can check it before it goes live.
```

## Something is broken

```
In Roadfinder, [what you did] and [what happened]. [Attach a screenshot.] Find the cause and fix it.
```

## Add documents to the library

```
I've added [document name] to public/library/[folder]. Add it to the library registry and
rebuild the library text so the AI Q&A can search it.
```

## New banner alerts

```
I've put new banner alert PDFs in data/banner_alerts/inbox in the roadfinder repo.
Load the banner alert workflow, file them, and tag the TC relevance of each one.
```

(Or attach the PDFs to the chat and ask Claude to put them in the inbox first.)

## Questions about traffic management rules

```
Load the MMS frame logic. [Your question, e.g. what frames and plates for a 100 km/h
approach to a 40 km/h worksite?]
```

```
Load the GIS datasets. [What data you need, e.g. which MRWA layer has culverts on Great Eastern Hwy?]
```

## Before a release / health check

```
Run a health check on roadfinder: lint, type check, unit tests, version consistency and docs
sync. Tell me what's out of step and fix it.
```

## Monthly maintenance

```
Check roadfinder's dependencies for security problems and outdated packages. Tell me what
needs updating and how risky each update is before changing anything.
```

## Refresh MRWA data

```
Refresh the offline MRWA road, signage and amenity data in roadfinder and tell me what changed.
```

## Claude prices changed

```
Anthropic's Claude prices have changed. Update the prices used for the cost estimates in roadfinder.
```
