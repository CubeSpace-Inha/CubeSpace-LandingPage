<div align="center">

<img src="assets/cube-face.gif" width="120" alt="CUBE SPACE 큐브 표정" />

# CubeSpace-LandingPage

**CUBE SPACE 소개 페이지**

[![Vercel](https://img.shields.io/badge/Vercel-배포됨-000000?logo=vercel)](https://cubespace-landing.vercel.app)
![HTML](https://img.shields.io/badge/HTML·CSS·JS-빌드_없음-7c5cff)

### 👉 [cubespace-landing.vercel.app](https://cubespace-landing.vercel.app)

<img src="qr/cubespace-qr-round.png" width="200" alt="소개 페이지로 가는 QR" />

</div>

큐브를 패드에 올리면 PC 창이 그 자리로 따라오는 CUBE SPACE를 소개하는 정적 페이지다. 서버나 빌드 없이 `index.html` 하나로 돌고, 휴대폰으로 보는 경우가 많아 휴대폰 화면을 기준으로 짰다(768px · 1024px부터 넓어진다).

## 🧭 페이지 구성

| 구역       | 내용                                                            |
| ---------- | --------------------------------------------------------------- |
| 첫 화면    | 큐브를 옮기면 모니터의 창이 다시 나뉘는 움직이는 그림           |
| `#why`     | 창 정리가 번거로운 이유와 CUBE SPACE의 답                       |
| `#demo`    | 시연 영상(YouTube)                                              |
| `#try`     | 직접 해보기: 큐브를 끌어 옮기면 창 그림이 따라 나뉜다           |
| `#how`     | 옮기기 · 두드리기 · 돌리기 · 들기 등 큐브 사용법                |
| `#faces`   | 큐브 LED 표정                                                   |
| `#app`     | PC 앱 화면과 기능                                               |
| `#inside`  | 하드웨어 수치와 부품                                            |
| `#team`    | 레포 링크                                                       |

휴대폰에서는 화면 아래에 "시연 영상 · 해보기" 버튼이 늘 떠 있다.

## 🔗 다른 레포에서 가져온 것

페이지 속 그림은 실제 제품 규칙을 그대로 옮겨 왔다. 원본이 바뀌면 여기도 맞춘다.

| 페이지에서                | 원본                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 첫 화면의 창 나누기       | [CubeSpace-Application](https://github.com/CubeSpace-Inha/CubeSpace-Application) `packages/protocol/src/split.ts` |
| 해보기(`#try`)의 창 나누기 | [CubeSpace-LayoutSimulator](https://github.com/CubeSpace-Inha/CubeSpace-LayoutSimulator) `PadForm.cs` `ComputeGrid` |
| 큐브 표정 · 색            | [CubeSpace-Firmware](https://github.com/CubeSpace-Inha/CubeSpace-Firmware) `host_test/look_expected.h` · `test_look.cpp` |
| 색 · 글꼴                 | Application `tokens.css`, [Pretendard](https://github.com/orioncactus/pretendard)(CDN)                      |
| `assets/app/*.jpg`         | 앱 화면 캡처(지금 · 프리셋 · AI 창 · 설정, 밝은 판 · 어두운 판)                                       |

## 📦 구조

```text
CubeSpace-LandingPage/
├── index.html   페이지 전체(HTML · CSS · JS)
├── assets/      큐브 얼굴(로고 GIF · SVG) · 앱 화면 캡처
└── qr/          페이지 주소 QR(카드형 · 둥근 흰 판 · 투명 배경, PNG · SVG)
```

## 🚀 로컬에서 보기

```
python3 -m http.server 8000
```

브라우저에서 http://localhost:8000 을 연다. `index.html`을 바로 열어도 되지만, YouTube 영상은 `file://`에서 막힐 수 있다.

## 데스크톱 앱 다운로드 연결

macOS와 Windows 설치본을 검증한 뒤 `index.html` 헤더에서 파일명이 일치하는 항목의 `data-release-url`에 로그인 없이 내려받을 수 있는 HTTPS 주소를 넣는다.

- Apple Silicon Mac은 `CubeSpace-mac-arm64.dmg`를 사용한다.
- Windows x64는 `CubeSpace-windows-x64.exe`를 사용한다.

두 주소를 모두 설정하면 다운로드 메뉴의 두 링크가 활성화된다. 주소가 비어 있거나 HTTPS 형식이 잘못되면 메뉴에 ‘설치 파일 공개 준비 중’이 표시된다.

## 🎬 시연 영상 바꾸기

`index.html`의 `YOUTUBE_ID`를 영상 ID로 바꾼다. 영상 주소 `https://youtu.be/XXXXXXXXXXX`에서 `XXXXXXXXXXX` 부분이다.

```js
const YOUTUBE_ID = "XXXXXXXXXXX";
```

`""`로 비우면 영상 자리에 "시연 영상 준비 중"이 보인다.

## ☁️ 배포

Vercel 프로젝트 `cubespace-landing`에 빌드 없이 폴더 그대로 올린다(Framework: Other).

- 이 레포를 Vercel 프로젝트에 연결해 두면 `main`에 push할 때마다 배포된다.
- CLI로 올릴 때는 `vercel --prod`. PowerShell이 `vercel.ps1`을 막으면 `vercel.cmd --prod`.

---

<div align="center">

© 2026 인하대학교 CubeSpace 팀 · [github.com/CubeSpace-Inha](https://github.com/CubeSpace-Inha)

</div>
