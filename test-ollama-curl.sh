#!/bin/bash
# 在終端機測試 Ollama / OpenAI 相容 API（不需擴充功能）
# 用法: ./test-ollama-curl.sh  或  bash test-ollama-curl.sh

URL="${1:-http://127.0.0.1:11435/v1/chat/completions}"
MODEL="${2:-translategemma:4b}"

echo "=== 測試 URL: $URL"
echo "=== Model: $MODEL"
echo ""

curl -s -X POST "$URL" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"Translate to Traditional Chinese. Reply with only the translation: Hello\"}],\"stream\":false}" \
  | head -c 2000

echo ""
echo ""
echo "=== 若上面有 JSON 且含翻譯結果就代表 API 正常；若連線失敗或權限錯誤會看到 curl 錯誤。"
