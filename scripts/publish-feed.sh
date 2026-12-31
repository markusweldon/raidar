#!/usr/bin/env bash
# Puts one feed.json on the `data` branch as a single commit without history, so hourly updates
# don't pile up. Doesn't touch the working tree or the current branch.
set -euo pipefail

file=${1:?usage: publish-feed.sh <feed.json>}
jq -e '.version == 1 and (.items | type == "array") and (.checkedAt | type == "string")' "$file" >/dev/null

export GIT_AUTHOR_NAME='github-actions[bot]' GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL

blob=$(git hash-object -w -- "$file")
# Vercel builds every branch unless that branch's own vercel.json says not to. There is no site on this one.
skip=$(printf '{ "git": { "deploymentEnabled": false } }\n' | git hash-object -w --stdin)
tree=$(printf '100644 blob %s\tfeed.json\n100644 blob %s\tvercel.json\n' "$blob" "$skip" | git mktree)
commit=$(git commit-tree "$tree" -m "Feed checked $(jq -r .checkedAt "$file")")
git push --force origin "$commit:refs/heads/data"
