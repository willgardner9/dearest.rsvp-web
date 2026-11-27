#!/bin/sh
# Find the images that a list of changed files affects.
# Input: file paths on stdin, one on each line.
# Output: the two lines `web=true|false` and `sites=true|false`.
set -eu

web=false
sites=false

while IFS= read -r path || [ -n "$path" ]; do
  case $path in
    apps/app/*) web=true ;;
    apps/sites/*) sites=true ;;
    # Both images use these files.
    packages/* | .github/* | package.json | yarn.lock | .yarnrc.yml | .nvmrc | vite.config.ts)
      web=true
      sites=true
      ;;
  esac
done

echo "web=$web"
echo "sites=$sites"
