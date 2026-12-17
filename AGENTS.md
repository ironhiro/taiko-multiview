# 태고 멀티뷰

오락실 태고 기체들의 유튜브 라이브를 한 화면에 모아 보는 사이트. 백엔드 .NET 10(`backend/`), 프론트 React + Vite(`frontend/`), 데스크톱 Tauri(`desktop/`).

실행, 설정, 배포 명령은 `README.md`, 화면 규칙은 `design.md`.

## 작업 규칙

- 답변과 진행 보고: 한국어. 코드 식별자, 명령어, 경로는 원문
- 커밋, push, PR, 배포: 사용자가 요청했을 때만. 확인한 것과 확인하지 못한 것을 나눠 보고
- 키, 토큰, 비밀번호를 커밋하거나 출력하지 않기
- 커밋 메시지와 PR: 영어 (기존 방식)

## 작업별로 먼저 읽을 문서

아래는 Claude Code용으로 쓴 절차지만 내용은 어느 도구에서나 유효. 해당 작업 전에 파일을 직접 읽고 따르기. "에이전트에게 맡긴다"는 단계는 하위 에이전트가 없으면 순서대로 직접 수행.

| 작업 | 문서 |
|---|---|
| 기능, UI, 버그 수정 | `.claude/skills/multiview-harness/SKILL.md` |
| 로컬 서버 띄우기 | `.claude/skills/multiview-local-env/SKILL.md` |
| 휴대폰 화면 확인 | `.claude/skills/mobile-verification/SKILL.md` |
| 성능 전후 비교 | `.claude/skills/perf-check/SKILL.md` |
| 종합 코드 리뷰 | `.claude/skills/code-review-harness/SKILL.md` |
| 개발 서버 배포와 확인 | `.claude/skills/deploy-dev/SKILL.md` |
| 실서버 배포 전 점검 | `.claude/agents/release-reviewer.md` |

## 검사

```bash
dotnet test TaikoLabsMultiview.slnx
cd frontend && npm test
cd frontend && npm run test:e2e   # 배포 전. WebKit 포함
```

## 지켜야 할 것

- 멀티뷰와 매장 등록기 화면은 `design.md` 가 우선. 새 테마를 입히는 디자인 스킬을 이 두 화면에 쓰지 않기
- 보이는 타일은 모두 실시간 재생. 썸네일이나 눌러서 재생하는 방식으로 바꾸지 않기
- 배포 순서: main 병합 → 개발 서버 자동 배포 → 확인 → 사용자 승인 → 같은 이미지를 실서버에. 설정만 바꾸는 경우도 같음
- 실서버에 올릴 때는 함께 나가는 커밋과 환경 변수도 확인
- `node_modules` 링크가 있는 worktree 는 링크를 먼저 끊고 삭제. Windows 가 링크를 따라가 원본을 지운 적 있음
- README 나 홍보 이미지에 손님 얼굴과 닉네임이 보이지 않게
