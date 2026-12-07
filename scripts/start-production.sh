#!/bin/sh
set -eu

npm run setup
exec node server.js
