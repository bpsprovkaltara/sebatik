#!/bin/sh
# scripts/browser-slot.sh: one browser lane per machine slot (TESTING.md §5e)
[ -n "$CI" ] && exec "$@"
exec with-browser-slot "$@"
