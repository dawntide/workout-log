# 인계 문서 (덮어쓰기)
- 갱신: 2026-12-18 10:20 KST / 브랜치: fix/home-card-title-wrap / HEAD: 7d8fa50f(#825) / 작성 도구: Claude Code

작업을 마치거나 중단할 때 이 문서를 **덮어써서** 갱신한다. 이력은 `docs/decisions.md`와 git에 있다. "현재 상태"는 2026-12-15에 운영 DB(Dev 계정, 읽기 전용)로 다시 확인했다(마지막 세션 12/14, rev 69). "다음 할 일 / 열린 항목"은 2026-11-03 메모리 이전분이라 검증하지 않은 항목이 섞여 있다.

## 현재 상태

- 규범 프로그램: REF5 Adaptive Strength **v1.6**(프로토콜 1.6, 엔진 516). 정본은 `docs/ref5-program-spec.md`.
- 사용자 플랜: "REF5 Adaptive Strength 프로그램 2"(9/05 시작, v1.4 출생을 이어감). **2026-12-15 운영 DB 확인, 12/14 세션까지(rev 69)**: SQ H3 87.5 / H2 92.5, BP 90, PULL 총중량 95(잠금 +20), DL 80, OHP 35. SQ 창 3이 12/05에 INCREASE로 닫혀 유지창 누적 0(정체 BASELINE). BP·PULL·DL은 창 3개 모두 INCREASE, OHP는 12/14 첫 INCREASE. BP는 12/14에 90×3×3 PASS(창 4의 1/4). 다음 집중 PULL, 다음 하드 H3.
- 11/09–12/14 9세션 주종목 FAIL·HOLD 0건. 4주(11/17–12/14) 하드 SQ 7회·마이크로 1회. 세션 메모 6/9건(수면 시간만), `body_measurement` 0행, 체중 상수 75.
- **12월 재평가 결론(2026-12-15): 진행 중.** 상세와 §26 수정안 초안은 [`notes/ref5-reevaluation-2026-12-15.md`](notes/ref5-reevaluation-2026-12-15.md). 진전 기준(BP 92.5 또는 SQ H3 95 창 증가)은 빨라도 BP 쪽 2027-02 중순(추정).
- TB 시절 무게(SQ 92.5×3×3, BP 90×3×3)와 비교하면 BP는 같은 무게에 닿았고 SQ H3는 5 kg 아래다.
- v1.6 보조 상한은 운영에서 동작했다: DL 80(12/02, v1.5였다면 막힘), OHP 35(12/14). 상태 패널 화면 표시는 여전히 브라우저로 보지 않았다.

## 진행 중

- **홈·운동 기록 기준 화면(12/17, #821 병합, 운영 배포)**: 승인된 시안대로 배경·카드 타일·판정창·홈 카드·기록 화면 제목/취소 위치를 바꿨다. 내용과 버린 대안은 `decisions.md` 2026-12-17 "홈·운동 기록 기준 화면". 배경·타일은 공통 스타일이라 모든 화면에 적용된다. 통과: lint·lint:design·typecheck·대비(14테마)·유닛(47+271)·E2E 81건(`glass-ui-layout`·`design-harmonization`, 로컬 dev, 설치된 Chrome). PR CI 통과. nightly(브랜치 실행 50032028827)는 270 통과·4 실패이고 `ref5-user-journey`는 통과. [미확인] iOS 실기기.
  - **홈 REF5 오늘 운동(12/18, 승인 후 구현, #823 병합 `c712ceda`, 운영 배포)**: 홈 오늘 카드가 REF5 세션 이름과 처방을 보인다. 시작 전이면 "지금 시작 기준" 미리보기(쓰기 없음), 시작했으면 동결 처방과 "이어서 하기", 기록이 있으면 기존 기록 표시. 결정과 버린 대안은 `decisions.md` 2026-12-18. 세션 시작 때 홈 캐시를 비우도록 `/generate`도 고쳤다(없으면 최대 90초 미리보기가 남음, E2E로 발견). 로컬 임시 Postgres·prod 빌드에서 `ref5-user-journey` 16건 통과, 홈 계산 10~25ms. [미확인] 운영 응답 시간, iOS 실기기. 다음: 새 홈 E2E가 다음 nightly에서 통과하는지 확인. 운영 주소는 `workout-log-two-bice.vercel.app`이다.
  - **운영 주소 오기 수정(12/18, #824 병합 `5477317f`)**: MCP 기본 접속 주소·OpenAPI `servers`·API 문서 `curl` 예시가 2026-08-26(#703·#704)부터 `workout-log-eight.vercel.app`(다른 앱, "Create Next App")을 가리켰다. 운영은 `workout-log-two-bice.vercel.app`. `WORKOUT_LOG_BASE_URL` 없이 MCP를 썼다면 PAT가 그쪽으로 갔으니 폐기·재발급할 것(사용자에게 안내함).
  - **320px 홈 카드 세션 이름 한 줄(12/18, agy 구현·검증 통과, 로컬 커밋, push 전)**: 지시 문서 `docs/plans/2026-12-18-home-card-title-wrap.md`(승인 시안 C). 제목 줄을 `flexWrap`으로 바꿔 자리가 모자랄 때만 세트 수가 제목 아래로 내려간다. 검증: typecheck·lint·lint:design·유닛(47+271), 로컬 임시 Postgres·dev에서 E2E "REF5 홈 오늘 카드"가 바꾸기 전 실패(제목 52px, 기대 26px)·바꾼 뒤 통과, 320·390px 라이트·다크 캡처가 시안과 같음. 다음: push·PR은 사용자 승인 후. 로컬 "Unauthorized"는 브라우저의 `/api/*`가 폴백 계정에서 401이라서다(홈은 서버에서 직접 읽어 정상) — 원인 미조사.
  - nightly 상시 실패 4건(`glass-ui-layout` 2·4·6·7, 12/16 main부터 확인) 수정(#822 병합). 앱 버그가 아니라 테스트가 CI 조건을 몰랐던 것: 통계 2건은 기록 없는 계정이 `/onboarding`으로 이동, REF5 패널은 `/program-store` 이동 전에 URL을 판정, 운동 관리는 쿠키 없는 폴백 계정이 프록시 모드 apps/api에서 401. REF5 패널 측정은 `e2e/ref5-start-panel.ts`로 빼서 `ref5-user-journey`(가입 계정)에서도 잰다(CI에서 건너뛰는 자리를 메움). nightly와 같은 조건(로컬 임시 Postgres, prod 빌드, 프록시)에서 재현 후 통과 확인. nightly 실행 50064633166에서 4건은 풀렸고(6번은 재시도로 통과), 간헐 실패하던 `api-tokens` 발급 테스트가 최종 실패했다. 원인: 시트가 열린 직후 `inert`인 사이에 `fill`하면 글자가 버려진다(trace로 확인, 앱 버그 아님). 시트가 조작 가능해진 뒤 입력하고, 터치 영역은 자리가 잡힐 때까지 다시 재도록 고쳤다. 이 두 수정 뒤 nightly 50078019674는 273 통과·1 건너뜀.
  - **화면 제목·검색창 통일(12/18, #825 병합 `7d8fa50f`, 운영 배포)**: 11개 화면의 맨 위 제목을 `V2SectionHeader level="h1"`로 통일해 같은 높이(홈 승인 위치)·30px에서 시작한다. 규칙은 `web/docs/design-guide.md` "화면 제목 규칙". 한국어 eyebrow를 한글로, 플랜 목록 제목을 카드 밖으로, 종목 관리 검색창 모서리를 16px로. 로컬 임시 Postgres(예시 기록 54건)·dev 서버에서 라이트·다크·320px 측정과 E2E 91건(`glass-ui-layout`·`design-harmonization`·운동 상세·종목 검색·계정) 통과. [미확인] 운동 기록 화면(로컬 폴백 계정에서 "Unauthorized"), iOS 실기기. 320px 홈 카드 제목 꺾임은 아래 항목에서 고쳤다.

- **글자 굵기 무시 수정(12/17, #820 병합, 운영 배포)**: `web/src/styles/base.css`의 `font-variation-settings: "wght" 400`이 상속돼 `font-weight`를 덮었다(2026-04-02 `960a6749`부터). 8개 화면 390px에서 500 이상으로 지정한 글자 423개 중 357개가 400으로 그려졌고, 그 줄과 `--fvs-normal` 토큰을 지워 0개가 됐다. 8개 화면(라이트·다크 390px, 라이트 320·1280px)에서 넘침·새 잘림·아이콘 굵기 변화 없음, 320px에서 긴 프로그램명 5개만 한 줄 늘었다. 통과: lint·lint:design·typecheck·대비·유닛(47+266)·E2E 81건(`glass-ui-layout`·`design-harmonization`, 로컬 dev 서버, 설치된 Chrome). [미확인] iOS 실기기, prod 빌드(CI에서 확인), 세트 기록이 있는 화면.
  - 회고에서 남은 제안(사용자 결정 전): 나머지 화면 일괄 적용, 시안과 나란히 놓은 캡처를 배포 조건으로 두기, 유리를 Paper·Obsidian에만 쓰기.

- **홈 카드 저장 후 목록(12/17, #819 병합)**: 저장 뒤 홈 "오늘의 운동 요약"이 "7세트 완료"인데 목록은 다음 세션(스쿼트·벤치·로우)이었다. 원인(코드·git으로 확인): 홈 처방 스냅샷은 진행 상태가 넘어간 다음 세션 것이고, 예전 홈은 오늘 기록이 있으면 `today.loggedExercises`(종목·최고 세트)를 보였는데 2026-03-29 디자인 개편(c563e032)에서 그 분기가 빠졌다. `homeCardExercises`(home-status.ts)로 되살렸다: 기록이 있으면 기록 목록(메인 표시 없음), 없으면 처방. 통과: web typecheck·lint·lint:design·test:unit(47+266), `next build --turbopack`(더미 DB). [미확인] 운영 화면(병합·배포 후 테스트 계정 12/17 기록으로 확인 예정).
- **운영 검수 버그 5건 + 라이트 시트 입력칸(12/17, #817·#818 병합, 운영 배포 vd060099)**: 운영(#816)을 테스트 계정(Greyskull LP, 12/16 운동 1회)으로 검수해 찾은 것. 고친 것과 원인(코드로 확인):
  1. PULL 종목 오표시: 판정 문구·사이클 개요 칩·플랜 상세가 PULL을 프로그램과 상관없이 "풀업"(플랜 상세는 맨몸 취급 "(체중)")으로 썼다. Greyskull·PPL의 PULL은 바벨 로우다. 판정 문구는 이벤트에 실린 실제 종목명(`decision.target`), 사이클 개요는 미리보기 세션의 PULL 종목(한 가지일 때), 플랜 상세는 progression-state의 새 additive 필드 `targetExerciseNames`(정의에서 읽음, `progression/target-exercise-names.ts`)를 쓴다. 종목을 모르면 예전 라벨 그대로.
  2. 통계 주간 볼륨 "최근 4주 0kg, -100%": 시리즈에는 기록이 있는 주만 오는데 행 개수로 반을 갈라 이번 주가 "전반"으로 갔다. 달력 주(UTC 월요일 기준)로 가른다(`weekly-volume-split.ts`).
  3. 판정 이력이 비REF5 플랜에서 늘 비었다: 컨트롤러가 REF5 분기에서만 `judgmentHistory`를 넣었다. 비REF5 분기에도 넣는다.
  4. 홈 "9/7 세트": 저장 뒤 처방은 다음 세션 것이라 오늘 9세트를 내일 7세트로 나눴다. 저장한 날은 "N세트 완료"(`homeSetCountLabel`).
  5. e1RM Y축 "105,105,105,104,104": 좁은 폭을 그대로 4등분해 정수 표기가 겹쳤다. 1·2·5×10^k 간격으로 범위를 잡는다(`niceAxisRange`, 체중 차트도 같은 컴포넌트).
  6. 라이트 시트 입력칸(플랜 이름·비밀번호): 시트 막이 흰색 92%~불투명이라 막을 한 겹 더 까는 칸이 바탕과 같았다. 라이트만 글자색 4%(github-light 3%)를 섞는다(`--v2-glass-sheet-field-tint`, 다크 0%). `test:a11y:contrast`가 읽는다.
  - 통과: web lint·typecheck·lint:design·test:unit(47+264)·test:a11y:contrast, core test 801·typecheck·lint:boundary·no-any, apps/api typecheck·test 28·lint:boundary, `next build --turbopack`(migrate 없이 더미 DB URL).
  - 운영 확인(테스트 계정, 라이트·다크): 2 주간 볼륨 "최근 4주 3.1t, +100%", 3 판정 이력 표시(Barbell Row 줄 포함), 5 Y축 107~103 겹침 없음, 6 라이트 입력칸 보임·다크 그대로, 1 플랜 상세 "Barbell Row". 4는 테스트 계정에 12/17 Day B 7세트를 앱으로 저장한 뒤 "7세트 완료" 확인(라이트).
  - #818: 운동 요약 시트의 사이클 개요 칩이 "풀업"으로 남았다(수동 플랜은 미리보기 세션이 비어 `sessions: []` 1번의 세션 기반 라벨이 안 걸림). 세션이 비면 정의에서 읽는다(`progressionExerciseNamesFromDefinition`). 운영에서 "Barbell Row 52.5kg" 확인.
  - [미확인] 입력칸 4% 농도가 실기기에서 충분히 보이는지, 플랜 파라미터로 종목을 바꾼 플랜의 PULL 이름(정의만 읽음).
  - 범위 밖으로 남긴 것(사소, 사용자 요청 없음): 영어 문구, KG 대문자, 최근 종목 원 겹침, 카드별 색 버튼. 기록 화면 날짜는 KST, 홈·캘린더는 기기 시간대라 클라우드 브라우저(UTC)에서 날짜가 엇갈렸다(미조사).
- **글래시 트렌드 조사 후속(12/16, #816 병합, 운영 배포 veeeb03b 12/17 00:30)**: 사용자가 조사 개선안 1~4를 골랐다. ① 투명도 줄이기 대체 조건에 `prefers-contrast: more`를 더했다(iOS Safari는 `prefers-reduced-transparency` 미지원이라 아이폰에선 '대비 증가'로만 켜짐). ③ 시트 패널이 시트 틀 높이 75% 이상이면 `data-tall`로 막을 불투명(같은 막 색 100%, 220ms 페이드). ④ 색을 입힌 바탕은 화면 주 버튼 하나만 — 홈 MAIN 번호·계정 아바타·독 기록 탭을 무색으로(독은 아이콘만 강조 글자색, 대비 검사 추가). ② 사용자가 "Apple 기준대로"를 골라 콘텐츠 카드 블러는 유지하고 위쪽 광택·하이라이트 선만 뺐다(`--v2-glass-card`·`-card-shadow`; 버튼·시트 패널 반사광은 유지). 근거 `decisions.md` 2026-12-16 "글래시 트렌드 후속". [미확인] 화면(로컬 브라우저 없음, 미리보기 보호), iOS 대비 증가 실기기. 지난 #815(시트 92%·32px)는 병합·운영 배포(v737a85f)됐고, 프로그램 상세 시트 타일 아래 뒤 카드 제목이 흐리게 남은 것은 ③으로 없어질 것으로 추정. 다크 위험 버튼 빨강이 옅은 점, 이슈 #727 닫기 여부는 그대로 열려 있다.
- **작은 의미색 면 유리화(12/16, #813 병합, 배포 재트리거)**: 완료·실패 세트 줄, 완료 개수 배지, PR 숫자 칸, 홈 아이콘 타일, 레벨 배지, 의미색 칩, 위험 보조 버튼이 `v2TintedGlass` + 본문색 글자, 상태색은 띠·점·테두리·아이콘. 강조 칩·선택 상태는 불투명(#810). `test:a11y:contrast` "state surface"·"set row cell" 검사 추가. 근거 `decisions.md` 2026-12-16 "작은 의미색 면". [미확인] 수정 후 화면(캡처 없음)·iOS 실기기.
- **전수조사 뒤 남은 불투명 면 유리화(12/16, #813 병합, 배포 재트리거)**: 운영 앱을 사용자가 만든 테스트 계정으로 라이트·다크 390px 점검(테스트 계정에 Greyskull LP 시작, 12/16 운동 1회 저장, 테마는 시스템 설정으로 되돌림). 입력칸·세트 줄·칩·배지·빈 막대·달력 이동 버튼·휠 선택 띠·프로그램 상세 세션 카드를 유리 변수로, 의미색 카드는 `v2TintedGlass`(`--v2-glass-tinted` + `--v2-glass-wash`)로. 이유·그대로 둔 것은 `decisions.md` 같은 날짜 항목. [미확인] 수정 후 화면 캡처(로컬 Playwright 브라우저 없음)·iOS 실기기.
  - 점검 중 본 것: 12/17 draft PR에서 고침(위 항목). Bench TM 52.5는 정상(시작 TM 50 + 2.5), `/settings/theme` 404는 링크가 없는 주소라 정상.
- **주 버튼 틴트 유리(12/16, #810 병합·운영 배포)**: `V2PrimaryBtn`·세션 카드 CTA·독 재생 버튼 활성·기록 저장 버튼·홈 MAIN 배지·계정 아바타가 `--v2-glass-primary`·`-danger`·`-success`(글자 `--v2-ink`). [미확인] iOS 실기기.
- **라이트 테마 틴트 유리 버튼 테두리 완화(12/16, #812 병합)**: 사용자 "라이트에서 외곽선이 이상". 운영 앱을 원격 브라우저(500px 창, 사용자가 만든 테스트 계정, 데이터 쓰기 동작 없음)로 열어 Paper 프로그램 스토어 "시작하기"를 4배 확대해 보니 옅은 라벤더 틴트 위에 진한 보라 1px 링이 따로 떠 있고 위쪽만 흰 반사광이라 테두리 색이 위아래로 달랐다(확인). `--v2-glass-primary-ring`(라이트 20%, 다크 48%)으로 링 농도만 테마별로 나눴다. 근거는 `decisions.md` 2026-12-16 "라이트 테마 틴트 유리 테두리 20%". [미확인] 수정 후 화면(배포 전이라 못 봄), 홈 운동 시작·저장 버튼(테스트 계정에 플랜·기록이 없어 안 보임), iOS 실기기.
- **바텀 시트·대화상자 유리화(12/16, #811 병합·운영 배포)**: 유리 기본값을 `:is(.app-shell, .mobile-bottom-sheet)`로, 유리 화면이 열려 있으면 시트 루트·패널에도 유리 변수. 패널 바탕 `--v2-glass-sheet-panel`(라이트 흰색 82%, 다크 paper 80%). 시트 안 인라인 11곳 교체. 근거·그대로 둔 것은 `decisions.md` 2026-12-16 "바텀 시트·대화상자도 유리로". [미확인] 화면 캡처(Playwright 브라우저 없음)·iOS 실기기.
- **카드 안 컨트롤 유리화(12/16, #803 병합·운영 배포)**: 입력 칸·셀렉트·검색·세그먼트·토글 트랙·카드 안 보조 버튼·기록 화면 칩·대기 세트 줄이 `--v2-glass-field`·`-field-focus`·`-field-shadow`·`-track`·글자색 기반 `--v2-glass-btn`을 쓴다. `test:a11y:contrast`가 농도를 읽어 14테마 4.5:1 검사. [미확인] 화면 캡처·E2E 로컬 실행(Playwright 브라우저 다운로드 차단), CI E2E는 통과.
- **iOS 홈 화면 앱 상태바 아래 오브 경계선(12/16, 글래스 작업 회귀)**: #797 배경 오브 뒤로 상태바 띠 바로 아래에서 파란 오브가 직선으로 시작한다. #804(오브 `inset: env(safe-area-inset-top)`, 가드 테스트), #805·#806(mask 페이드), #807(`--v2-bg`→투명 덧칠)은 모두 병합·배포됐지만 실기기 캡처의 오브 영역 픽셀이 #803 때부터 같다. **원인(픽셀 근거, 확인)**: `statusBarStyle: "default"` 홈 화면 앱은 상태바 칸을 iOS가 body 바탕색으로 칠하고, 웹 화면 안의 `env(safe-area-inset-top)`이 0이다. 그래서 env() 길이를 쓴 수정이 전부 길이 0이었다. 새 CSS는 기기에 도달했고(#803·#804 띠 색 변화), 운영 빌드 CSS에도 덧칠이 들어 있다. 다른 오브 요소는 없다. #808에서 덧칠 길이를 `env() + 96px`로 바꿨고, 실기기 캡처(다크·라이트)에서 경계선이 사라진 것을 확인했다(완료). 메타 변경 없음.

- **라이트 A안 구현·Codex 독립 검증 통과**(12/16, 기준 `3572b758`). `web/src/styles/layout.css`에서 라이트 기본 `--v2-glass-alpha` 62%→48%·`--v2-glass-sheen` 0.4→0.2 및 테마별 불투명도(`solarized-light` 58%·`kanagawa-lotus` 54%·`catppuccin-latte` 69%·`github-light` 82%, `paper`/`tokyo-night-day`/`gruvbox-light` 기본 48%)를 적용하고 내부 타일 72%·다크·`--v2-glass-shine`·투명도 줄이기를 유지했다.
  - agy 통과: `a11y-contrast-check`(14테마 AA 통과, 계산상 카드 최저 대비 Paper 4.82:1 / GitHub Light 4.56:1, 보조 버튼 기본·hover·active 최저 5.22:1), `design-lint`, `eslint`, `tsc --noEmit`, `run-unit-tests`(45 + 255), `DB_MIGRATE_ENABLED=0` `next build --turbopack`(54/54), Chrome 읽기 전용 E2E 130건(`glass-ui-layout`, `design-harmonization`, `a11y-runtime`, `color-themes`), Chrome 390×844·1440×960 전후 캡처(Paper 홈·운동 관리·통계), 라이트 6종·Obsidian·`prefers-reduced-transparency: reduce` 회귀 확인. 12/16 #802 검사 10건 통과, 운영 배포 READY 및 deploy 성공. 운영 HTTP 200과 CSS 기본 48%·반사광 20% 확인.
  - Codex 확인 — diff·14테마 대비·디자인 린트 통과. Chrome Paper 홈·운동 관리·통계 390×844 및 1440×960 가로 넘침 없음. 라이트 7종·Obsidian 계산값, Paper 보조 버튼 3상태와 CDP 투명도 줄이기 확인. 통계는 로컬 0세션 상태였다.
  - [미확인] iOS Safari 실기기, OS 투명도 줄이기 실토글, 기록 중 저장 바, 전체 여정 E2E.

- **#800 후속 글래스 UI 4·5차**(12/16, #801 운영 READY 확인). 운동 관리·통계 필터·보조 버튼·넓은 화면 배경과 기간 달력·삭제 접근성을 보완했다. 로컬 Chrome에서 320px 토요일 선택과 삭제 취소 포커스 복귀 확인. 테스트 6은 관리자 목록 GET을 약 4.5초 지연해도 정상 실행됐다(정상·지연 2건 통과, skip·DELETE 0건).
- 로컬 lint·타입·디자인·14테마 대비·유닛·빌드 및 관련 E2E 91건 통과. [미확인] iOS Safari 실기기, OS 투명도 줄이기 토글, 기록 중 저장 바, 전체 여정 E2E.

- **전면 글래스(#800 머지됨, 사용자가 2026-12-15 배포 승인)**: #799는 머지됨. 사용자가 일반 카드 블러 금지를 뒤집는 안을 승인해 바깥 카드를 반투명 + 블러로 바꿨다. 규칙은 `web/docs/design-guide.md` §1-6, 이유는 `decisions.md` 2026-12-15 "전면 글래스".
  - 통과: lint, lint:design, test:a11y:contrast(유리 대비 가드 추가), test:unit(45 + 255), E2E 89건(glass-ui-layout·design-harmonization·link-navigation·a11y-runtime, 로컬 dev 서버).
  - typecheck는 소스 오류 0건, 세션 이전에 생성된 `.next/types/app/plans/context/page.ts` 1건만 남는다.
  - [미확인] iOS Safari 실기기의 렌더와 스크롤(`/stats`가 블러 카드 최다), 세트 기록이 있는 운동 화면, DB에 쓰는 여정 E2E, prod 빌드.
  - C: 드라이브가 가득 차 dev 서버가 500을 낸 적이 있다(ENOSPC). 빌드 전에 여유를 확인한다.
- #797 후속 모바일 UI와 회귀 검사 [PR #798](https://github.com/dawntide/workout-log/pull/798) 머지·운영 배포 완료. main과 origin/main 모두 b9eec4d0.
- 로컬 web lint·lint:design·typecheck·test:unit(가드 45, 앱 255)·next build --turbopack 및 Chromium 관련 17건 통과. PR 10개 검사 통과. db-migrate·db-seed·[deploy](https://github.com/dawntide/workout-log/actions/runs/49471766183) 성공.
- Vercel 운영 도메인 READY 및 SHA 일치 확인. 비로그인 /calendar → /login HTTP 200, 320px에서 달력·통계·REF5 새 CSS 로드 확인. 주요 화면 장애 시 직전 정상 배포 4e862239가 복구 후보.
- 이번 배포에 남은 작업 없음. 이후 구현은 Gemini Hydrogen에 문서로 위임하고 매번 복사용 프롬프트를 사용자에게 제시. 최종 검증은 Codex 담당.
- [미확인] 전체 E2E, 운영 로그인 이후 화면, 운동 중 저장 바, iOS 실기기.

- **삭제 계정 차단 함수 search_path 고정(2026-12-11, 브랜치 `fix/guard-function-search-path`)**: Supabase 보안 어드바이저의 `function_search_path_mutable` 2건 해소. 운영 DB(public·dev 스키마)에는 사용자 승인으로 Supabase MCP를 통해 먼저 적용했고, 다시 점검해 함수 경고가 사라진 것을 확인했다(AGENTS.md의 에이전트 운영 DB 쓰기 금지에 대한 예외로, 사용자가 이 변경을 명시적으로 승인함). 저장소에는 prod `0033_guard_fn_search_path`, dev `0016_guard_fn_search_path`로 같은 내용을 넣었다(멱등). 남은 어드바이저 경고는 `pg_net`이 public에 등록된 것 하나이며 사용자 결정으로 그대로 둔다. 이유는 [`decisions.md`](decisions.md) 2026-12-11.
- **Nightly E2E 스토어 목록 검사 복구(2026-11-23, PR #793)**: #788이 공개 시드에 추가한 `Coach-Prescribed Sessions` 카드를 기대 목록에 반영했다. PR 체크 10개 통과 후 main `22192c14`에 머지했다. [머지 후 nightly](https://github.com/dawntide/workout-log/actions/runs/45094122339)는 Chromium 265개가 모두 통과했다. `db-migrate`·`db-seed`·`deploy`도 성공했다.
- **보조 상한 v1.6 머지·배포 완료(2026-11-12, PR #786, main `f3947827`)**: DL·OHP 상한을 직접 작업중량으로 비교한다(`DL ≤ SQ H3`, `OHP ≤ floor2.5(BP 집중 × 0.5)`). 프로토콜 1.6 · 프로그램 6 · 엔진 516. 사용자가 수정안과 머지를 각각 승인했다. 머지 전 CI 9개 체크(E2E 포함) 통과, 머지 뒤 prod·dev 마이그레이션·시드와 프로덕션 배포 성공.
  - 소급 금지: 완료 리듀서가 세션 스냅샷의 프로토콜로 상한 규칙을 고른다(v1.4·v1.5는 종전 REF 상한). 고정 테스트는 `ref5-auto-progression.test.ts`.
  - 배포 직후 운영 DB(읽기 전용): `plan_runtime_state`는 rev 50 그대로이고 DL 77.5, OHP 32.5다. 저장된 프로토콜 표시는 아직 `1.5`이며 읽을 때 `1.6`으로 이어지고 다음 쓰기 때 바뀐다.
  - 운영에서 [미확인]: 다음 세션 미리보기와 상태 패널의 표시 상한(DL 85, OHP 42.5 예상). 사용자의 다음 세션 때 확인한다. 다음 DL·OHP 4회 창(현재 각 1/4)이 올-PASS로 닫히면 2.5씩 오른다.
  - 사용자는 TUI를 쓰지 않는다(2026-11-12 확인). 구버전 TUI 바이너리의 409는 지금 실사용 문제가 아니다.
  - §19.7 보존 판단 기준의 수치는 에이전트 초안이다. 사용자가 따로 확정하지는 않았다.
- **코치 처방 세션 머지·배포 완료(2026-11-12, PR #788, main `af181772`)**: 사용자가 제안서 Q1–Q5에 답해 승인했다(전부 구현 / `generated_session` 재사용 / 메모 양식 / 일지는 프로젝트 메모리 / 토큰은 전환 시점에 발급). 설계와 달라진 점은 [`coach-prescribed-sessions-proposal.md`](coach-prescribed-sessions-proposal.md) 9절, 이유는 [`decisions.md`](decisions.md) 맨 아래.
  - 들어간 것: 시드 템플릿 `coach-prescribed`(프로그램 스토어 노출), `PUT`·`GET /api/plans/:planId/coach-sessions/:date`(PAT 공개 표면), `buildSession`의 코치 분기, MCP 도구 `prescribe_session`·`get_prescribed_session`, 기록 화면의 처방 근거 카드와 **세션 메모 입력란(모든 플랜)**. DB 스키마 변경과 마이그레이션은 없다.
  - 로컬 확인(임시 Postgres + dev 서버): 처방 PUT 201, 같은 본문 재전송 `unchanged`, 검증 오류 400, 카탈로그 밖 종목 400, 기록 화면에 처방과 근거 표시, UI로 저장(세트 9개·메모·세션 연결), 저장 뒤 PUT 409, 처방 없는 날 빈 세션 안내, `plan_runtime_state` 0행.
  - 머지 뒤 확인: 머지 전 CI 9개 체크(E2E, `Verify coach sessions` 포함) 통과. 머지 뒤 `db-migrate`·`db-seed`·`deploy` 성공, Vercel 프로덕션 배포 완료. 운영 DB 읽기 전용 조회로 `program_template`에 `coach-prescribed` v1이 있고, Dev 계정 REF5 상태는 revision 50 그대로(SQ 85·BP 87.5·PULL 92.5)이며 코치 플랜은 0개임을 봤다.
  - 운영 API 테스트(2026-11-12, 테스트 계정 `f7e726df`(`role='test'`)의 `read_write` PAT, 코치 플랜 `ea74f192`): 2027-12-31에 PUT 201(`Back Squat`→`High-Bar Back Squat` 정규화), 같은 본문 재전송 200 `unchanged:true`, 무게만 바꾸면 200 revision 2, GET 일치, 범위 밖 값 400(`details` 4건), 없는 날짜(2027-02-30) 400, 카탈로그에 없는 종목 400 `COACH_UNKNOWN_EXERCISE`(행 안 생김), 보관된 REF5 플랜 PUT·GET 400 `COACH_PLAN_REQUIRED`, `generatedSessionId`를 단 POST /api/logs 201 뒤 GET `locked:true`·PUT 409 `COACH_SESSION_LOCKED`. 전후로 Dev 계정 REF5 `plan_runtime_state`는 revision 50·state md5 동일, Dev 계정의 새 로그·generated_session 0건.
  - 정리: 테스트 처방(generated_session `72c31a97`)과 수행 기록 `67ce9f4f`는 사용자가 가드된 SQL로 지웠고 읽기 조회로 0행을 확인했다. 테스트 계정 코치 플랜에는 앱을 열 때 생긴 빈 처방 행 2개(2026-11-12, 2028-01-01, 종목 0·기록 0)가 남아 있다.
  - 발견(미수정): ①`validateCoachPrescription`은 **최상위 모르는 필드**(예: `"extra":1`)를 거부하지 않고 무시한다(종목·세트 수준만 검사). `docs/api/README.md`의 "모르는 필드는 400"과 어긋난다. ②기록이 연결돼 잠긴 뒤에도 `generated_session.status`는 `PLANNED`로 남는다(의도인지 미확인).
  - [미확인]: 운영 화면(스토어 카드·시작 시트 문구, 기록 화면의 처방 근거 카드·세션 메모 입력란)은 브라우저로 보지 않았다.
  - 사용자가 정할 것: (머지와 CI 검증 추가는 2026-11-12에 승인받았다. `db:verify:coach-sessions`는 CI E2E 잡의 seed 뒤에서 돈다.) 운영에서 코치 플랜을 실제로 쓰기 시작하는 시점과 `read_write` 토큰 발급은 프로그램 전환 때다.
  - REF5 화면에도 세션 메모 입력란이 보인다. 판정에는 쓰이지 않는다(`workout_log.notes`).
- 2026-11-12 방향성 자문에서 낸 의견(결정 아님): 3일 연속이 가능하면 가운데 날을 쉬어 하드 SQ 2회를 받는다, PULL 집중 다음 날 OAP를 피한다([`decisions.md`](decisions.md) (9)의 재검토 조건인 48시간 내 HOLD/FAIL 재발이 10/30에 충족됨), 체중 실측 전에는 감량을 시작하지 않는다. 10/18 FAIL을 연속일 피로로만 설명하기는 약하다(6/07–09 SQ 82.5×5×3 사흘 연속 뒤 6/11 92.5×3×3 완료).
- (12/15 재평가로 대체) §21.1 3창 평가는 세 번째 창이 닫히는 12월 초~중순 예상. 그때 "SQ H3 90–92.5에서 깨끗한 반복으로 TB 수준을 넘는가"를 기준으로 본다(의견).
- **12월 재평가 완료(2026-12-15, 결론 진행 중)**: [`notes/ref5-reevaluation-2026-12-15.md`](notes/ref5-reevaluation-2026-12-15.md). §26 수정안 1순위(유지창 뒤 반복 3→4)는 초안만 썼고 사용자가 보류를 골랐다(2026-12-15): SQ나 BP 판정창이 다음에 유지로 닫히면 그때 승인 여부를 다시 묻는다. 다음 재평가 제안 시점은 BP 92.5 창 마감(2027-02 전후). 아래는 11월 맥락.
- **12월 재평가 예정(사용자 결정 2026-11-12)**: 앱 이전 시트 기록(2024-02~2026-01)과 앱 기록을 합친 전체 히스토리 검토를 [`notes/training-history-review-2026-11-12.md`](notes/training-history-review-2026-11-12.md)에 남겼다. 재평가는 그 문서 6절 절차대로 한다. 요지: SQ·BP 추정 1RM이 2024-05 이후 프로그램과 무관하게 약 100 근처이고, 2025-08 이후 15개월에 낮은 무게 재시작이 7번이다. 사용자는 REF5를 그대로 진행한다. **2026-11-14 사용자 확정**: 진전은 BP 92.5 또는 SQ H3 95 창이 증가로 닫히는 것, 막힘은 과거 천장 이하(BP ≤ 90, SQ H3 ≤ 92.5)에서 §15 정체 감소가 기록되는 것, 그 사이는 진행 중이다. 12월 재평가의 §26 후보 1순위는 유지창에서 반복 먼저 늘리기(3회 → 4회, 4회×3세트 뒤 +2.5)이고 스펙·엔진은 아직 바꾸지 않았다(12월에 §26 수정안으로 제안). 세션 메모 안내 문구에 식사·조절을 넣었다. 80~85% 세트 증량은 그다음 순서의 에이전트 제안으로 남아 있다(미확정).
  - 시트 원본·CSV·상세 정리본은 저장소에 두지 않았다(프로젝트 공유 폴더 `history/`). 앱으로 가져오기는 사용자 승인 전이라 하지 않았다.
- 이 맥락 이전 작업(프로젝트 지침·메모리 → 저장소). 프로젝트 지침 정리는 사용자 승인 후 별도로 진행.

## 다음 할 일 / 열린 항목

1. **(완료 2026-11-03) `docs/design.md` 신설.** 정본(스펙, 레이어 문서 등)을 가리키는 색인으로 만들었다. 내용 복제는 하지 않는다.
2. **(완료 2026-11-03) 공유 폴더 자료 이전.** `docs/research/ref5-evidence-2026-10/`(출처 341건·주장 24건·반박 검토·내부 분석·재실행 스크립트, `README.md`가 색인, 새 프로그램·§26 근거 작업은 여기서 시작)와 `docs/notes/`(`ref5-context.md` 현재 기준 요약 외 4건). 스크린샷 폴더는 이전하지 않음(공유 폴더에만 존재, 미참조). 근거: [`decisions.md`](decisions.md) 맨 아래.
3. **REF5 열린 항목**(출처 [`docs/notes/ref5-context.md`](notes/ref5-context.md) §5):
   - 체중 입력 — 감량을 시작하면 그날부터 실측 입력 필요(AGENTS.md 함정 참조).
   - 평가 권고 중 미착수: 판정 밖 기록(수면·클라이밍·통증·무릎·스탠스), §21.1 사전 등록 보강(예전 최고 무게를 넘기 전 INCREASE는 효과 증거로 세지 않음), 플랜 전환 전 상태 수기 기록 규율.
   - 알려진 구조적 비용: OHP 동결(§22.4 #5), DL이 SQ 상한에 묶여 창이 버려짐, PULL 볼륨 veto 사실상 미발동(§22.4 #10), 플랜 전환 시 창·정체 이력 초기화.
   - 팔꿈치(헤비 풀업 + OAP + 클라이밍): 되돌리기 권장 조건은 팔꿈치 통증 2주 이상 또는 PULL 집중창 2연속 유지. 48시간 PULL↔OAP 분리 §26 규칙은 48시간 내 HOLD/FAIL 재발 시 재검토([`decisions.md`](decisions.md) 9).
   - §21.1 3창 평가에서 재검토할 것: 166시간 허용(§26 후보, v1.5로 사실상 무의미해짐), 볼륨 +1세트(§23.1 순서), §8 엔진의 연속일 처리(n=1이라 #766에서 보류).
4. **미채택 제안**(ChatGPT 검토, 2026-10-14, 승인 안 됨): P0 문서·UI 수정(일부는 #760으로 반영), P1 관찰 데이터, P2 순서 SQ→OAP→BP→OHP, P3 SQ V 3×5→4×5. P2·P3는 근거 부족으로 보류.
5. **의심 사항 A–F 판정**(2026-10-14): A OAP 쌍 순서·휴식 UI 갭(L1→L2→R1→R2, 판정과 무관, 미착수), B 스펙 문구 결함(#760에서 정정), C 문구만 정리(#760), D·E·F 스펙이 알고 받아들인 비용(§22.4 #9–#11).
6. **문서 점검에서 나온 백로그**(2026-11-09, #776 작업 중 발견, 미착수):
   - `V2Switch`가 `<label>` 밖에 있는 5곳: `rest-timer-page-content.tsx` 3곳(휴식 타이머 설정, 사용자 화면), `save-policy-section.tsx` 2곳(관리자 화면). 헤드리스 Chromium에서는 탭해도 토글되지 않았다. 실기기 확인 전이고 덮는 E2E가 없다. 규칙은 [v2 primitives README](../web/src/components/v2/primitives/README.md).
   - `AGENTS.md`의 apps/api 인증 폴백 설명이 플래그로 production 폴백이 열리는 것처럼 읽힌다. 코드는 production에서 항상 닫는다(`apps/api/src/auth.ts`).
   - `docs/codebase-audit-2026-07.md`의 앵커 인터셉터 "기우로 판명" 문단이 낡았다. `app-shell.tsx`의 `defaultPrevented` 처리와 `link-navigation.spec.ts` 가드가 이미 있다.
   - `apps/tui/README.md` 로드맵에 overrides가 아직 "다음"으로 남아 있다(이미 구현됨).
7. **전체 점검**(2026-11-11). 결과로 올린 PR 7개(#778–#784)를 모두 main에 머지했고 프로덕션 배포까지 성공했다(HEAD `3926a106`). 머지된 브랜치는 원격·로컬 모두 지웠다.
   - 운영 확인(DB 읽기 전용): 배포 전부터 있던 세션 1개가 접속 후 `sha256:` 형식으로 바뀌고 활성으로 남았다(평문 행 승격 경로 동작 확인). 나머지 활성 세션 2개는 아직 평문이고 다음 접속 때 바뀐다.
   - 운영에서 화면으로 [미확인]: 통계 필터에 스쿼트·풀업·OHP가 나오는지(#778), `/exercises`에서 admin 수정·삭제(#782), 설정 세션 목록의 "현재 세션" 표시(#784), 휴식 타이머 표시(#779).
   - 후속: 2027-05-10 이후 세션 토큰의 평문 분기 제거(`decisions.md`). 운영 env에 `WORKOUT_AUTH_USER_ID`가 있는지는 [미확인](있어도 #780으로 가입 시 이전은 막힌다).
   - 남은 것([미확인], 서브에이전트 보고만): `.next/cache` CI 캐시, `eslint-config-next`·`@types/node`·`tsx` 버전 불일치, REF5 저장마다 전체 replay, `requireAuth` 세션 2회 조회, `auth_event_log`·만료 토큰 보존 정책 없음(`pruneExpiredApiTokens` 호출처 0건은 확인), 통계 메모리 캐시 인스턴스 로컬, 로그인 속도 제한 폴백, `logAuthEvent` 빈 catch, 플랜 생성 시 템플릿 visibility 검사, Material Symbols FOUT, `revalidatePath("/workout/log")`.
   - 남은 것(확인): `apiMutate` 기본 전체 캐시 무효화(`web/src/lib/api.ts:429`), 통계 부트스트랩 직렬 await(`get-stats-page-bootstrap.ts:150,151,245`), 통계 클라이언트 폴백의 `/api/exercises?limit=200`(`use-stats-1rm-controller.ts:144`), core의 `test`·`lint:boundary` 스크립트가 POSIX 전용이라 Windows에서 `pnpm` 스크립트로 안 돈다(Git Bash에서 명령을 직접 실행).

## 막힌 점

- **운영 DB의 `public`·`dev` 54개 테이블에서 RLS가 꺼져 있다(정책 0건).** 2026-11-11 확인: `anon`·`authenticated`에 두 스키마 USAGE와 테이블 권한이 없어 Data API로는 읽히지 않고, 보안 어드바이저도 RLS 경고를 내지 않는다. 긴급은 아니고 방어 겹이 하나뿐인 상태다. 같은 어드바이저 경고: `guard_deleted_account_write`의 `search_path` 미고정, `pg_net`이 `public`에 설치됨.
- 에이전트는 운영 Supabase에 직접 쓸 수 없다(차단됨, 읽기 전용 조회만). 기록 정정은 앱 UI 또는 사용자가 실행하는 가드된 SQL.
- 9일 공백 뒤 정상/micro 선택 같은 질문에는 §19.4가 둘 다 허용하며, 지난번(2026-10-29)에는 정상(SQ H3 85 + PULL 집중)을 권고했다. 결정이 아니라 권고였다.

## 참고 (운영 환경)

- 호스팅·인증·경로·로컬 env 상세는 2026-11-05에 `AGENTS.md`에서 `docs/agent-reference.md`로 옮겼다.
- 세션 평가 Supabase 프로젝트: `edaoieuohxtqiyzcwnjj`(workout-log-prod), Dev 계정 필터는 AGENTS.md 함정 참조.
- 휴식 종료 Web Push(#755)는 서버 흔적이 거의 없다: `rest_push_schedule` 행은 claim/cancel 때 삭제, Vercel hobby는 런타임 로그 미보존. 확인 가능한 증거는 `pg_stat_user_tables`의 `public.rest_push_schedule` 누적 카운터(2026-10-29 기준 ins 44 / upd 8 / del 44)와 `net._http_response`(약 6시간 보존, 날씨 앱 cron `weather-push-check`는 같은 DB라 제외). "푸시가 안 옴" 보고는 먼저 PWA를 홈 화면에 다시 추가했는지(iOS 재설치 = 구독 소실)와 "휴식 끝 알림" 토글을 확인한다. 2026-10-29 사례가 그랬고, 화면 안내 추가는 사용자가 거절했다.
