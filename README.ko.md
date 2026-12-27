# Mira for Paseo

[English](README.md) · **한국어** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

Mira는 PC와 휴대폰에서 에이전트 대화를 관리하는 Paseo 플러그인입니다. 사이드바에 대화를 상태별로 모으고 각 답변 아래에 **답장**과 **되돌리기**를 추가합니다. 사이드바에서 대화를 열지 않고도 실행 요청을 승인하거나 질문에 답할 수 있습니다.

[사용 가이드](docs/guide.ko.md) · [데이터와 모델 사용](docs/guide.ko.md#데이터와-모델-사용) · [변경 이력](CHANGELOG.md) · [영어 사용 영상 (1분 35초, MP4)](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@9443195dd21288fee356fb6ab759cae5578495e4/Mira-Walkthrough-EN.mp4) · [회신 필요 미리보기 (영어 45초, MP4)](https://cdn.jsdelivr.net/gh/june-oh/paseo-mira@b511eee25ea28b5394fca1ae031e4fa2022313d3/Mira-Twelve-Agents-EN.mp4)

## 설치

Paseo 0.21.5 이상이 필요합니다. Paseo 호스트에서 다음 명령을 실행합니다.

```sh
paseo plugin add git:june-oh/paseo-mira
```

Paseo의 **설정 → 사이드바 → 보기**에서 **아이콘 사이드바**를 선택합니다.

## 개발

Node.js 22.19 이상이 필요합니다. 저장소 루트에서 다음 명령을 실행합니다.

```sh
npm ci
npm run typecheck
npm test
```

## 라이선스

[Apache-2.0](LICENSE). 서비스 로고에는 [별도 라이선스](licenses/LOGOS.md)가 적용됩니다. 이 중 세 개는 상업적 이용이 금지됩니다.

[GitHub Sponsors에서 Mira 후원하기](https://github.com/sponsors/june-oh)
