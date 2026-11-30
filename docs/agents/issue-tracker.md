# Issue tracker: GitHub

Issues and specs live in GitHub Issues for
`persegersten/agentic-spring-lab`. Use the `gh` CLI.

## Operations

- Create: `gh issue create --title "..." --body-file <file>`.
- Read: `gh issue view <number> --json number,title,body,labels,comments`.
- List: `gh issue list --state open --json number,title,body,labels`.
- Comment: `gh issue comment <number> --body-file <file>`.
- Apply or remove labels: `gh issue edit <number> --add-label "..."`
  or `--remove-label "..."`.
- Close: post the explanation as a comment, then `gh issue close <number>`.

Before the first issue creation in a session, verify the target with
`gh repo view --json nameWithOwner`. File issues only in this repository.

## Relationships

Use GitHub sub-issues for parent-child relationships and native issue
dependencies for blockers. If unavailable, put `Part of #<parent>` and
`Blocked by: #<number>` at the top of the child body, and link children
in the parent's task list. A ticket is unblocked when all blockers are closed.

## Skill conventions

- “Publish to the issue tracker” means create a GitHub issue.
- “Fetch the relevant ticket” means read the GitHub issue.

## Pull requests as a triage surface

PRs as a request surface: no.

## Wayfinding

The map is an issue labelled `wayfinder:map`. Link tickets as sub-issues
and label them `wayfinder:research`, `wayfinder:prototype`,
`wayfinder:grilling`, or `wayfinder:task`.

Select the first open, unassigned child with no open blockers, in map order.
Claim it by assigning yourself. Resolve it with an explanatory comment,
close it, and add the result and link to the map's Decisions-so-far.
