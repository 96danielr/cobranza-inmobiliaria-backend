#!/bin/bash

echo "🔑 Obteniendo token de autenticación..."
TOKEN_RESPONSE=$(curl -X POST http://localhost:3000/api/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@alicante.com", "password": "admin123"}' \
  -s)

TOKEN=$(echo $TOKEN_RESPONSE | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ Error obteniendo token"
  echo $TOKEN_RESPONSE
  exit 1
fi

echo "✅ Token obtenido: ${TOKEN:0:20}..."

echo "📤 Enviando archivo Excel..."
curl -X POST http://localhost:3000/api/import/excel \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./INFORME ALICANTE .xlsx" \
  -s | jq .
