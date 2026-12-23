#!/usr/bin/env bash
# Fills the empty host with demo chats in every state. The mock provider answers them.
paseo provider ls
space() { mkdir -p "$RUNNER_TEMP/$1"; paseo workspace create --isolation local --path "$RUNNER_TEMP/$1" --title "$2" --no-background --json | node -e 'const d = JSON.parse(require("fs").readFileSync(0)); console.log(JSON.stringify(d).match(/wks_[a-z0-9]+/)[0])'; }
chat() { paseo run --no-wait --provider mock/ten-second-stream --workspace "$1" --cwd "$RUNNER_TEMP/$2" --title "$3" "$4"; }
web=$(space shop "[웹] 쇼핑몰 개편"); app=$(space app "[앱] 모바일 앱"); doc=$(space paper "[문서] 논문 정리")
echo "$web $app $doc"
chat "$doc" paper "참고문헌 형식 맞추기" "짧게 정리해 줘"
chat "$web" shop "결제 오류 원인 찾기" "원인을 찾아 줘"
sleep 14
chat "$web" shop "이미지 최적화 명령 실행" "emit synthetic permission with long options"
chat "$app" app "배포 방식 정하기" "emit synthetic questions"
chat "$app" app "저장소 주소 확인" "emit synthetic questions freeform"
chat "$doc" paper "논문 목차 계획" "emit synthetic plan approval"
chat "$app" app "로그인 실패 재현" "emit synthetic turn failure"
chat "$web" shop "검색 속도 측정" "hold a running shell tool call for 1500000ms"
sleep 3
paseo ls -a -g
