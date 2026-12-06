#!/usr/bin/env bash
# Print one version's CHANGELOG entry (no "## <version>" heading).
#
# Usage: release-notes.sh <version> [changelog]
# Example: ./scripts/release-notes.sh 0.3.0 packages/newsletter/CHANGELOG.md
set -euo pipefail

version="${1:?usage: release-notes.sh <version> [changelog]}"
changelog="${2:-packages/core/CHANGELOG.md}"

notes="$(
	awk -v v="$version" '
		/^## / {
			if (found) exit
			heading = $0
			sub(/^## +/, "", heading)
			sub(/[ \t]+$/, "", heading)
			if (heading == v) { found = 1; next }
		}
		found { print }
	' "$changelog"
)"

notes="$(printf '%s\n' "$notes" | sed -e '/./,$!d')"

if [ -z "$notes" ]; then
	echo "No CHANGELOG entry for ${version} in ${changelog}" >&2
	exit 1
fi

printf '%s\n' "$notes"