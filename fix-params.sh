#!/bin/bash

# Fix payments controller
if [ -f "src/modules/payments/controller.ts" ]; then
  sed -i '' 's/const { id } = req\.params/const { id } = req.params as { id: string }/g' src/modules/payments/controller.ts
fi

# Fix portal controller
if [ -f "src/modules/portal/controller.ts" ]; then
  sed -i '' 's/const { id } = req\.params/const { id } = req.params as { id: string }/g' src/modules/portal/controller.ts
fi