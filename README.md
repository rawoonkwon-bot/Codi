# Codi

<img src="src/ui/duck.svg" width="148" alt="통통한 흰 오리 Codi">

**Your little coding buddy.** 작업하다 눈을 돌리면 가끔 혼자 커피를 마시거나 작은 로봇을 조립하고 있는 데스크톱 오리입니다.

## 설치와 공유

[GitHub Releases에서 설치 파일 받기](https://github.com/rawoonkwon-bot/Codi/releases/latest)

받는 사람의 운영체제에 맞게 **파일 하나만** 보내세요. Electron과 그림, 소리 생성 코드가 패키지에 들어 있습니다. 일반 펫 기능에는 Node.js, Codex, 계정, 인터넷이 필요 없습니다.

| 대상 | 보낼 파일 | 받는 사람의 설치 방법 |
| --- | --- | --- |
| Windows x64 | `Codi-Setup.exe` | 실행해 사용자 계정에 설치한 뒤 시작 메뉴에서 Codi를 엽니다. |
| macOS Intel 및 Apple Silicon | `Codi.dmg` | 디스크 이미지를 열고 Codi를 응용 프로그램 폴더로 복사한 다음 실행합니다. |

GitHub 릴리스는 Windows와 macOS 빌드 머신에서 패키징합니다. Linux 교차 빌드 방법도 아래에 기록했습니다. Windows 게시자 서명과 Apple Developer ID 서명·공증은 없습니다. Mac에는 로컬 애드혹 서명을 적용했습니다. SmartScreen이나 Gatekeeper가 경고하거나 실행을 차단할 수 있습니다. 다른 컴퓨터에 배포하기 전에 해당 OS에서 서명·공증과 설치 검증을 권장합니다. 업데이트와 제거 전에는 트레이나 메뉴 막대에서 Codi를 종료하세요.

## 함께 지내기

- **오리 위에 마우스 올리기** — 작업 메뉴가 나옵니다. 톱니바퀴 또는 오리 우클릭으로 설정을 열 수 있습니다. 투명한 부분은 아래 창을 클릭할 수 있도록 포인터 위치에 따라 입력을 전환합니다.
- **오리 잡아 옮기기** — 날개와 발을 버둥거리고, 놓으면 착지 후 잠시 삐집니다. 화면 가장자리에서 메뉴는 위나 아래로 자리를 바꿉니다. 다른 모니터로 드래그할 수 있습니다.
- **트레이 / 메뉴 막대** — 위치 초기화, 항상 위, 걷기, 설정, 종료를 제공합니다. 오리가 보이지 않으면 위치 초기화를 선택하세요.
- **설정** — 크기, 걷기, 행동 빈도, 생각 버블, Codex, 완료 댄스와 소리, 항상 위, 로그인 시 시작을 바꿀 수 있습니다. 로그인 시 시작은 설치본에서 사용합니다. 위치, 설정, 직접 선택한 CLI 경로는 Electron 사용자 데이터 폴더의 `nest.json`에 저장합니다.

기본적으로 눈을 깜빡이고 숨을 쉽니다. 무작위 대기와 가중치를 사용해 걷기, 두리번거리기, 기지개, 엎드려 자기, 구르기, 노트북, 커피, 안경, 로봇 조립, 생각, 춤 중 한 가지를 고릅니다. 지폐, 전구, 벌레, 커피, 빵, 노트북, 바나나는 오리가 상상하는 그림입니다. 모델의 추론이나 대화 내용을 표현하지 않습니다. 제공된 원본 오리 그림의 윤곽과 비율을 따라 SVG를 그린 뒤 눈, 날개, 발을 따로 움직이도록 구성했습니다.

### 꾸벅꾸벅 낮잠

<img src="docs/codi-nap.gif" width="270" alt="두 번 꾸벅이고 발을 숨긴 다음 부리를 날개에 기대어 잠드는 Codi">

잠들 때 한쪽씩 발을 숨기고 날개를 접습니다. 잠든 동안에는 등과 고개가 숨결에 따라 살짝 움직입니다. 잠에서 깰 때는 고개를 들고 눈을 비비듯 깜빡인 뒤 몸을 일으킵니다. 잠든 오리도 마우스로 바로 들어 올릴 수 있습니다.

## Codex 연결

기본값은 꺼짐입니다. 받는 컴퓨터의 Codex 설치와 권한을 사용합니다. 이 앱은 별도 API 키를 요구하지 않습니다.

1. 설치된 Codi를 트레이 또는 메뉴 막대에서 종료하고 새 버전으로 업데이트합니다. **설정 → Codex 연동 → 자동 찾기**를 선택하세요. 이미 CLI에서 로그인했다면 다시 로그인할 필요가 없습니다.
2. Codi가 [Codex CLI](https://developers.openai.com/codex/cli/) 실행 파일을 자동으로 찾습니다. npm 최신 버전의 `vendor/<대상>/bin`과 구버전의 `vendor/<대상>/codex`, 독립 설치본, 데스크톱 앱에 포함된 CLI 경로를 확인합니다. Windows에서는 필요한 경우 현재 계정의 Microsoft Store 패키지 위치를 읽습니다.
3. 파일을 못 찾으면 **CLI 직접 선택**을 이용하세요. Windows의 경우 PowerShell에서 `(Get-Command codex).Source`로 확인한 `codex.exe`, npm의 `codex.cmd` 또는 `codex.ps1`을 선택할 수 있습니다. npm 바로가기를 고를 경우 인접한 공식 CLI 패키지의 실행 파일만 사용합니다. Mac에서는 터미널의 `command -v codex`가 알려주는 파일이나 CLI가 포함된 Codex.app을 선택하세요. 본인이 설치한 신뢰할 수 있는 파일만 선택하세요. **자동 찾기**를 누르면 수동 경로와 포트가 해제됩니다.
4. **서버 연결됨**은 `codex app-server proxy`를 통해 같은 서버의 상태를 볼 수 있다는 뜻입니다. 서버가 없으면 Codi가 `codex app-server`를 기본 stdio 방식으로 실행해 **로컬 기록**을 표시합니다. 기존 앱 로그인만으로 동일한 서버에 연결되는 것은 아닙니다. 서버가 나중에 켜지면 **다시 연결**을 누르세요.
5. 이미 신뢰할 수 있는 로컬 App Server가 WebSocket을 제공하는 경우에만 **고급 설정 → 로컬 포트**를 입력합니다. Codi는 `127.0.0.1`로만 연결하며 수신 포트를 열지 않습니다. 별도 토큰 인증이 필요한 서버는 지원하지 않습니다.

**실시간 상태의 범위**  다른 클라이언트가 동일한 서버에서 실행하는 작업만 실시간 상태를 공유할 수 있습니다. 기존 Codex 데스크톱 앱, 독립 CLI, 웹·클라우드의 모든 작업에 자동으로 접근하는 공개 인터페이스는 확인되지 않았습니다. 새 서버를 띄우는 것만으로 기존 작업이 옮겨지지 않습니다. 로컬 기록 모드에서는 저장된 결과가 보일 수 있지만 다른 프로세스의 진행·승인 상태를 추측하지 않습니다.

- 초기화 후 `thread/list`로 최근 대화형 세션 24개를 조회합니다. 공유 서버에서는 `thread/loaded/list`와 `thread/read`로 추가 로드된 세션의 메타데이터도 가져옵니다. 연결 실패 시 최대 60초 간격까지 지수 백오프로 재연결합니다.
- `thread/status/changed`와 조회 결과에서 `active`, `waitingOnApproval`, `waitingOnUserInput`, `idle`, `systemError`를 구분합니다. 작업 중에는 노트북이나 생각 버블이 나타나며, 승인·입력이 필요하면 날개를 흔듭니다. Codi는 요청에 응답하거나 승인하지 않습니다.
- `turn/completed` 이벤트 또는 `thread/turns/list`의 마지막 턴을 사용합니다. 완료, 실패, 중단을 구분하고 단순히 대기로 바뀌었다고 완료 처리하지 않습니다. 기록만 있고 결과를 모르면 ‘저장됨’으로 표시합니다. CLI 버전에 따라 일부 메서드와 알림을 사용할 수 없습니다. 완료 소리는 완료 댄스를 켰을 때 함께 재생됩니다.
- 메뉴에 세션 이름 또는 첫 메시지의 짧은 일부가 보일 수 있습니다. 화면 공유 시 유의하세요. 세션 목록과 제목은 메모리에서만 관리합니다. Codi는 인증 정보와 대화를 별도 파일에 기록하지 않습니다.
- 작업 선택 시 UUID 형식의 세션은 `codex://threads/<id>`로 이동을 요청합니다. 앱이 링크를 처리하지 못하면 앱 열기를 시도합니다. OS가 링크를 수락한 뒤 실제로 어떤 화면을 열었는지는 확인할 수 없습니다. CLI만 설치된 환경에서는 앱 바로가기를 쓸 수 없습니다.

참고한 공식 자료는 [App Server 문서](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md), [프로토콜 타입](https://github.com/openai/codex/blob/main/codex-rs/app-server-protocol/src/protocol/v2/thread.rs), [소켓 전송 방식](https://github.com/openai/codex/blob/main/codex-rs/app-server-transport/src/transport/unix_socket.rs), [스레드 링크](https://github.com/openai/codex/blob/main/codex-rs/tui/src/thread_links.rs) 및 CLI 0.172.0-alpha.2의 생성 타입입니다. 개발자 문서 사이트는 이 환경에서 HTTP 403으로 접근이 제한됐습니다.

## 개발과 빌드

Node.js 24와 npm을 사용합니다. 프로젝트 루트에서 실행하세요.

```sh
npm ci
npm start
```

| 명령 | 용도 |
| --- | --- |
| `npm run build` | TypeScript 컴파일, Vite 번들링, 트레이·ICO·ICNS 생성 |
| `npm run win` | Windows에서 electron-builder로 x64 NSIS 설치 파일 생성 |
| `npm run mac` | macOS에서 electron-builder로 Universal 앱 및 DMG 생성 |

결과는 `release/`에 생깁니다. 정식 배포 시 각 OS의 인증서와 macOS 공증 환경은 빌드 머신에서 별도로 구성하세요. 인증 정보는 저장소에 넣지 마세요.

- `src/main/index.ts`는 투명 창, 모니터 좌표, 트레이와 설정을 관리합니다. `platform.ts`는 OS별 실행 경로와 로그인 실행을 처리합니다.
- `src/main/codex.ts`는 읽기 전용 세션 관찰을 담당합니다. 렌더러는 샌드박스에서 동작하며 `preload.ts`를 통해 필요한 명령만 보냅니다.
- `src/ui/duck.svg`, `art.ts`, `motion.ts`에서 그림과 상태별 움직임을 수정할 수 있습니다. SVG 요소를 재사용하며 정지 상태에서는 프레임 빈도를 줄이고 숨겨진 화면에서는 루프를 멈춥니다.

### 이번 Linux 교차 빌드에 사용한 경로

일반 개발에는 위의 OS별 빌드 명령을 권장합니다. 이번에는 Electron 45.7.0의 공식 배포 ZIP 세 개와 SHA-256 목록을 사용했습니다. 해당 ZIP을 아래 경로에 두거나, 네트워크에서 내려받으려면 `-c.electronDist` 옵션을 생략하세요. Python 3, NSIS 3, rcodesign 0.29, xorriso 1.5.6, libdmg-hfsplus의 dmg가 PATH에 필요합니다.

```sh
npm ci
npm run build
npx electron-builder --dir --win --mac --x64 -c.electronDist=/tmp/electron-dist -c.win.signExecutable=false --publish never
npx electron-builder --dir --mac --arm64 -c.electronDist=/tmp/electron-dist --publish never
python3 tools/cross-win.py
python3 tools/cross-mac.py
```

Windows에서는 사용자별 NSIS 설치 파일을 생성합니다. Mac에서는 두 아키텍처의 Mach-O 실행 파일을 하나로 묶고 V8 스냅샷을 함께 넣습니다. 이어서 애드혹 서명된 `release/mac-universal/Codi.app`과 응용 프로그램 폴더 바로가기를 포함하는 DMG를 만듭니다. macOS에서 직접 배포본을 생성할 때는 Xcode 명령줄 도구와 `npm run mac`을 사용하세요.

## 빌드 및 테스트 기록

TypeScript와 Vite 빌드를 진행하고 GitHub Actions의 Windows 및 macOS 빌드 머신에서 패키지를 생성합니다. **사용자 요청에 따라 테스트는 실행하지 않았습니다.** 앱 실행, 설치·제거, Mac 이미지 마운트, 보안 경고, 실제 Codex 연결, 포인터 통과와 드래그, 다중 모니터 배율, 로그인 시 시작, 성능과 메모리 사용량은 검증되지 않았습니다.
