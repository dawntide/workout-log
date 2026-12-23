# 인계 문서 (덮어쓰기)
- 갱신: 2026-12-23 KST / 브랜치: claude/texas-row-press-progression-1798014703 / 기준: 99b64bf(#842) / 작성 도구: Claude Code

작업을 마치거나 중단할 때 이 문서를 **덮어써서** 갱신한다. 이력은 `docs/decisions.md`와 git에 있다. "현재 상태"는 2026-12-15에 운영 DB(Dev 계정, 읽기 전용)로 다시 확인했다(마지막 세션 12/14, rev 69). "다음 할 일 / 열린 항목"은 2026-11-03 메모리 이전분이라 검증하지 않은 항목이 섞여 있다.

## 현재 상태

- 규범 프로그램: REF5 Adaptive Strength **v1.6**(프로토콜 1.6, 엔진 516). 정본은 `docs/ref5-program-spec.md`.
- 사용자 플랜: "REF5 Adaptive Strength 프로그램 2"(9/05 시작, v1.4 출생을 이어감). **2026-12-15 운영 DB 확인, 12/14 세션까지(rev 69)**: SQ H3 87.5 / H2 92.5, BP 90, PULL 총중량 95(잠금 +20), DL 80, OHP 35. SQ 창 3이 12/05에 INCREASE로 닫혀 유지창 누적 0(정체 BASELINE). BP·PULL·DL은 창 3개 모두 INCREASE, OHP는 12/14 첫 INCREASE. BP는 12/14에 90×3×3 PASS(창 4의 1/4). 다음 집중 PULL, 다음 하드 H3.
- 11/09–12/14 9세션 주종목 FAIL·HOLD 0건. 4주(11/17–12/14) 하드 SQ 7회·마이크로 1회. 세션 메모 6/9건(수면 시간만), `body_measurement` 0행, 체중 상수 75.
- **12월 재평가 결론(2026-12-15): 진행 중.** 상세와 §26 수정안 초안은 [`notes/ref5-reevaluation-2026-12-15.md`](notes/ref5-reevaluation-2026-12-15.md). 진전 기준(BP 92.5 또는 SQ H3 95 창 증가)은 빨라도 BP 쪽 2027-02 중순(추정).
- TB 시절 무게(SQ 92.5×3×3, BP 90×3×3)와 비교하면 BP는 같은 무게에 닿았고 SQ H3는 5 kg 아래다.
- v1.6 보조 상한은 운영에서 동작했다: DL 80(12/02, v1.5였다면 막힘), OHP 35(12/14). 상태 패널 화면 표시는 여전히 브라우저로 보지 않았다.

## 진행 중

- **Texas Method 벤치·오버헤드프레스 격주(12/23, #843 draft, 병합 승인 대기)**: 사용자가 "격주 방식으로"를 골랐다. 홀수 주는 볼륨·강도일 벤치 + 회복일 프레스, 짝수 주는 반대다. 벤치는 2주에 +2.5kg(전에는 매주), 프레스는 자기 강도일로 2주에 +2.5kg, 로우는 매주 +2.5kg이다. 템플릿 버전 2로 넣어 이미 시작한 플랜의 구성은 그대로다. 결정·근거·대안은 `decisions.md` 2026-12-23 "Texas Method 벤치·오버헤드프레스 격주". 바꾼 곳: `seed.ts`, `program-engine/session-schedule.ts`(주차·일정 칸), `generateSession.ts`, `reducer.ts`, `program-store/model.ts`, 시작 컨트롤러, 캘린더·지난 세션 요약. 병합 뒤 `db-seed`가 버전 2를 운영에 넣었는지 확인한다. 운영에 기록 있는 Texas 플랜은 없다(읽기 조회). [미확인] iOS 실기기.
- **저장한 기록을 고치면 미달이 성공으로 바뀌던 버그(12/23, #842 병합 `99b64bf`, 사용자 승인, 운영 배포)**: 편집 초안이 판정 표식을 빠뜨렸다. Starting Strength·StrongLifts·PPL·PHUL은 미달 뒤 그대로 다시 저장하면 80 → 82.5(데드리프트 85)로 올랐고, "실패"로 표시한 세트는 Greyskull·Asymptote를 뺀 모든 프로그램에서 같은 증상이었다. Operator·Fighter·Zulu의 미달은 실패 횟수만 지워지고 처방은 안 바뀌었다. 이제 열어서 그대로 저장하면 세트와 판정이 똑같다(공개 프로그램 16개, 로컬 DB). 결정·근거는 `decisions.md` 2026-12-23 "저장한 기록을 고쳐도". 바꾼 곳: `web/src/lib/workout-record/model.ts`(`createPlannedSnapshotMatcher`, `groupLoggedExercises`), `load-workout-log-context.ts`(`setType`). 운영에는 영향받은 플랜이 없다(읽기 조회). [미확인] 브라우저 화면, iOS 실기기.
- **Madcow·nSuns가 성공해도 무게가 안 오르던 버그(12/23, #840 병합 `5ed868e`, 사용자 승인, 운영 배포)**: 기록 저장이 EX_ 키와 처방 reps를 빠뜨려 판정이 family 키에 쌓였다. 이제 진행 행에 `slotProgression` 표식을 달아 키를 싣는다. 로컬 DB 2회전(1RM 100): Madcow 80 → 82.5, nSuns 벤치 95% 세트 85 → 90(AMRAP 4회). 미달도 이제 실패로 센다. 결정·근거는 `decisions.md` 2026-12-23 "Madcow·nSuns 진행 키". 바꾼 곳: `generateSession.ts`, `reducer.ts`(`deriveInitialState`), `web/src/lib/workout-record/model.ts`. 운영의 두 프로그램 플랜은 데모 계정 2개이고 기록이 없다(읽기 조회). [미확인] 브라우저 화면, iOS 실기기.
  - 저장한 기록을 다시 편집하면 진행 키가 사라지던 것도 같은 곳에서 고친다. GZCLP·Texas에도 있던 문제다(GZCLP T1 미달 기록을 편집하면 홀드 75 → family 키 증량 105).
  - **발견(→ 위 "기록 편집" 항목에서 고침)**: Starting Strength 등은 저장한 기록을 편집하면 미달한 날이 성공으로 바뀐다.
- **Texas Method 첫 주가 입력한 1RM을 따르게(12/23, #839 병합 `fe9e530`, 사용자 승인, 운영 배포)**: 첫 주가 시드 예시 무게였고 첫 강도일 뒤에는 넣은 1RM보다 무거운 5회가 나왔다(스쿼트 1RM 100: 강도 130 → 102.5). 이제 강도 85%·볼륨 76.5%·회복 68%에서 시작하고 성공하면 한 단계씩 오른다. 결정·근거·대안은 `decisions.md` 2026-12-23 "Texas Method 첫 주". 바꾼 곳: `program-registry.ts`(`SLOT_START_PERCENT`), `generateSession.ts`, `reducer.ts`, `model.ts`, 시작 화면 안내. [미확인] 브라우저 화면, iOS 실기기.
  - **발견(→ 위 "Madcow·nSuns" 항목에서 고침)**: Madcow·nSuns는 성공해도 다음 처방이 오르지 않는다. 기록 저장은 EX_ 키를 싣지 않아(`toWorkoutLogPayload`는 `_s{n}` 키만) 진행 상태가 family 키(BENCH 등)에 쌓이는데, 처방은 `params.trainingMaxKg`의 EX_ 시작값을 먼저 읽는다. 로컬 재현: Madcow 스쿼트·벤치·로우 상태 85, 처방 80 그대로. nSuns는 프론트 스쿼트·백스쿼트처럼 다른 운동의 판정도 한 상태에 섞인다.
  - Texas Method의 로우·OHP가 계속 같은 무게이던 것은 위 "Texas Method 벤치·오버헤드프레스 격주" 항목에서 고친다.
  - **발견(미수정)**: 단순 LP 시작 화면은 처방에 쓰이지 않는 운동(파워 클린, PPL·PHUL 보조)의 1RM도 묻는다.
- **GZCLP 첫 처방이 입력한 1RM을 따르게(12/23, #838 병합 `c4c8c7b`, 사용자 승인, 운영 배포)**: 첫 처방이 시드 예시 무게였고 다음 처방은 넣은 1RM을 넘었다(벤치 1RM 100이면 T2 60 → 102.5, 랫풀다운 45 → 100). 이제 T1은 1RM의 75%, T2는 55%에서 시작하고 성공하면 한 단계씩 오른다. T3는 예시 무게에서 시작해 실제 든 무게로 이어지며, 시작 화면은 T3용 1RM을 묻지 않는다. 결정·근거·대안은 `decisions.md` 2026-12-23 "GZCLP 첫 처방". 바꾼 곳: `generateSession.ts`, `reducer.ts`(`deriveInitialState`), `program-registry.ts`, `model.ts`(`OneRmTarget.firstLoads`), 시작 화면 컨트롤러·시트, E2E 입력 칸 수. [미확인] 브라우저 화면, iOS 실기기.
  - 같은 PR에서 #837의 틀린 안내를 고친다: 파워 클린과 PPL·PHUL 보조 운동은 예시 무게로 처방되는데 "첫 처방 …"이 떴다.
- **단순 LP 첫 처방이 시작 무게를 따르게(12/23, #837 병합 `83f8733`, 사용자 승인, 운영 배포)**: Greyskull·Starting Strength·StrongLifts·PPL·PHUL은 첫 기록 전까지 시작 화면에서 넣은 값 대신 시드 예시 무게를 처방했고, 다음 세션부터는 넣은 1RM의 100%를 기준으로 증량했다(벤치 1RM 100이면 62.5 → 102.5). 이제 1RM의 80%를 시작 무게로 저장하고 첫 처방부터 그 무게를 쓴다. 시작 화면은 입력 칸 아래에 "첫 처방 80kg · 1RM의 80%"를 보인다. 진행 상태가 있는 플랜과 기록이 연결된 세션은 바뀌지 않는다. 결정·대안은 `decisions.md` 2026-12-23 "단순 LP 첫 처방". 바꾼 곳: `generateSession.ts`(`applyManualRuntimeWeightOverrides`), `program-registry.ts`(`LINEAR_START_PERCENT`), 시작 화면 컨트롤러·시트, `web/integration/reliability.test.ts`. 운영 시작 화면(Starting Strength, 500px 라이트)에서 메인 운동 안내를 확인했다. [미확인] 전체 E2E(야간), 플랜을 만들어 첫 처방 보기, iOS 실기기.
  - GZCLP의 같은 증상은 위 항목에서 고친다.
- **Greyskull 처방에 실제 무게 반영(12/23, #836 병합 `cba7470c`, 사용자 승인, 운영 배포)**: 사용자가 "실제 무게 반영"을 골랐다(범위는 Greyskull만). 처방보다 무겁게 들고 작업 세트를 전부 목표 횟수로 채우면 다음 처방이 가장 가벼운 작업 세트 무게에서 증량된다(처방 52.5, 62.5×5×3 → 65). 규칙·경계 사례·버린 대안은 `decisions.md` 2026-12-23 "Greyskull 처방에 실제 무게 반영". 바꾼 곳: `reducer.ts`(`collectGreyskullCompletedLoads`), `autoProgression.ts`(`loadBasis` 표식), `feedback-catalog.ts`(문구), `web/integration/reliability.test.ts`. [미확인] 운영 화면, 브라우저 E2E "Greyskull: AMRAP 7 …"(야간 실행), iOS 실기기.
  - 검수 때의 "62.5를 손으로 더 무겁게 넣었다"는 추정은 틀렸다. 앱이 첫 처방으로 62.5(시드 예시 무게)를 냈다. 위 "단순 LP 첫 처방" 항목에서 고친다. 운영 홈은 병합 뒤 정상으로 열리고 테스트 계정의 다음 처방(55·52.5·52.5)은 그대로다. 새 규칙이 적용된 기록 저장은 운영에서 해 보지 않았다.
- **시트 안 타일 중립 회색(12/23, #834 병합 `f1113a6`, 사용자 승인, 운영 배포)**: 사용자가 "최근 디자인 방향과 안 맞으면 규칙도 개선"하자고 해서, 12/17 #821에서 남긴 "시트 안 타일 = paper-2"(Paper 테마 베이지)를 `--v2-glass-sheet-tile`(라이트 글자색 5%, 다크 paper-2 72%)로 바꿨다. `design-guide.md` 유리 절, `a11y-contrast-check.mjs` 시트 타일 검사 갱신. 결정·대안은 `decisions.md` 2026-12-23 "시트 안 타일". [미확인] 운영 화면, iOS 실기기.

- **Hono 4.13.27 · MCP SDK 1.32.3 업데이트(12/23, draft PR, 병합 승인 대기)**: 버전과 lockfile만 바꿨다. 올리기 전에도 이 앱에 해당하는 취약점은 없었다. 해당 여부 근거와 zod를 남긴 이유는 `decisions.md` 2026-12-23 "Hono 4.13.27". 로컬에 의존성을 설치하지 않아 검증은 CI로 한다. [미확인] 운영 화면.

- **Next.js 16.5.3 · Drizzle ORM 0.45.4 보안 업데이트(12/23, #835, 사용자 승인으로 병합)**: 버전·lockfile과 `next.config.ts` 두 줄(`agentRules`·`experimental.agentUpgrade` 끔)만 바꿨다. 이 앱에 해당하는 취약점과 버린 대안은 `decisions.md` 2026-12-23 "Next.js 16.5.3". 로컬에 의존성을 설치하지 않고 lockfile만 갱신해 검증은 전부 CI로 했다: PR CI 전부 통과(린트·타입·유닛 47+274, prod 빌드 E2E, Vercel 미리보기 E2E). 홈 번들은 339.9KB → 323.3KB(한도 340KB). 전체 E2E(프록시 모드) 브랜치 실행 51250163075(#836 병합 전 코드): 274 통과·1 건너뜀(#833에서 바꾼 문구 E2E 포함). 운영 v3422d14에서 홈·통계·PR 이력·기록·종목 관리·계정 화면 정상(테스트 계정, 500px 라이트). [미확인] 다크, 운영에서 기록 저장, iOS 실기기.

- **운영 검수 11건 수정(12/23, #833 병합 `16384cf`, 사용자 승인, 13:12 운영 배포)**: 운영 500px 라이트·다크로 세트 완료 취소·미달 표시·휴식 스위치 탭·종목 761종·통계 기간 라벨·캘린더 "2주차 1일차"·플랜 "자동 진행"·기록 복구 문구 확인. 로그인 화면은 로그아웃하지 않아 못 봤다. 바꾼 문구에 걸린 E2E 4개는 병합 후 야간 실행에서 확인 필요. 운영(vd4f8f84)을 테스트 계정(Greyskull LP)으로 500px 라이트·다크 검수한 뒤 사용자가 "전부"를 골랐다(처방 무게 규칙 4번은 설계 변경이라 제외, 이슈 #727은 안 건드림). 결정과 버린 대안은 `decisions.md` 2026-12-23 "운영 검수 11건".
  1. 기록: 완료한 세트의 반복 칸을 비우면 "0회 완료"로 남던 것 → 비우면 미입력(`CHANGE_SET_REPS` value null), 목표 반복은 입력 상태 `plannedRepsPerSet`에서 읽는다(이제 목표 미달은 "미달"로 보인다). 카드 n/3 판정을 하단 진행률과 같은 `isWorkoutSetCompleted`로.
  2. `V2Switch`: 투명 체크박스 위를 트랙이 덮어 label 밖 스위치(휴식 타이머 3개, 캘린더 시트)가 탭으로 안 바뀌었다 → input `z-index:1`, 트랙 `pointer-events:none`.
  3. 종목 관리 목록이 761종 중 200종만 → API 상한 200→1000(`LIST_MAX`, 응답 모양 그대로), 화면은 1000 요청. 로딩 중 "0 종목" 대신 대시, 검색 중엔 "검색 결과".
  5~6. Greyskull 등 MANUAL+진행 레지스트리 템플릿을 "자동 진행"으로(`templateHasAutoProgression`, 플랜 `params.autoProgression`), 상세 칩에서 "manual" 태그 숨김, 설명 끝 "/ 태그 … / v1" 제거, 자체 템플릿 부제 "앱 자체 프로그램". 로그인 브랜드 IronGraph→Workout Log.
  7·10·11. 통계 기간 7일/1개월/3개월/1년(ALL은 실제 365일이었다), 휴식 +30초, 데이터 관리 문구 한글화, 부위 라벨 한글(`exerciseCategoryLabel`), 캘린더 카드 제목 "2주차 1일차"(`sessionKeyToReadableLabel`), 판정 문구 "렙"→"회", 홈 e1RM 0.1kg·"추정 1RM", 홈 "이번 주"→"최근 7일"(실제로 최근 7일 창), 주간 볼륨 전반 0이면 "새로 시작", 기록 복구·"기록 수정" 문구, 설정 아이콘(내보내기 download, 바·원판 weight).
  - 안 고친 것: 8 종목 이름 한/영 섞임(판정·플랜 상세 한글은 12/18 결정, 기록·홈 영문은 카탈로그 이름 — 통일 방향은 사용자 결정), 9 시트 안 베이지 타일(→ 위 "시트 안 타일 중립 회색" PR), 하위 화면 뒤로 버튼 위치(12/18 제목 규칙의 의도), 4 처방 무게 규칙(→ 위 "Greyskull 처방에 실제 무게 반영").
  - 통과: web typecheck·lint·lint:design·test:unit·test:a11y:contrast, core typecheck·test·lint:boundary, apps/api typecheck·test·lint:boundary. 바꾼 문구에 걸린 E2E(기간 버튼, "기록 수정", 판정 "회") 갱신. [미확인] E2E 실행(PR CI로 확인), 운영 화면, 320/390px, iOS 실기기.

- **운영 빈틈 9건 수정(12/18, #828 병합 `82e2d799`, 사용자 승인)**: 운영(v59cf03d)을 테스트 계정으로 점검해 찾은 9건. 내용과 버린 대안은 `decisions.md` 2026-12-18 "운영 빈틈 9건".
  1. `/stats/prs` 목록이 운영에서 비었다: React Compiler(운영만 켜짐)가 목록 JSX를 안정적인 virtualizer 인스턴스에 묶어 첫 렌더(0행)를 재사용(컴파일 출력으로 확인). 가상화를 빼고 그냥 그린다. [미확인] 운영 화면(배포 후).
  2. 남은 불투명 베이지 타일(통계·PR 행·1RM 차트·플랜 컨텍스트·종목 없음·빈 상태 아이콘)을 유리 토큰으로, 선택된 세그먼트·칩은 새 `--v2-glass-selected`.
  3·4. 캘린더 옵션·세션 요약 제목을 `V2SectionHeader level="h1"`로(#825 규칙). 캘린더 보기 값 한글(월간/주간).
  5. 플랜 카드 "관리"·스토어 "만들기"를 보조 버튼으로(화면당 색 버튼 1개). 6. 캘린더 선택일 라벨 중복 제거, eyebrow "일정".
  7. 영어·대문자 라벨 한글화(추정 1RM, 향상 kg, 프로그램 태그·레벨 배지 등, `tag-labels.ts`). PULL 판정 문구·플랜 상세는 카탈로그 한글 별칭(`koreanExerciseLabel`).
  8. PR 기록 종목 필터를 전체 카탈로그 대신 기록 있는 종목만(전체 기간 `fetchPrsList`, 응답 형태 그대로).
  9. 날짜 표기를 앱 언어로 고정(`Intl`), 다크 차트 Y축 글자 크기·색. PR 칩 0.0kg은 기록 2회라 맞는 값(단위만 붙임). 근육군 회복 0%는 cold start 한계(8주 미만 기록도 8로 나눔) — 사용자가 "기록 주 수로"를 골라 #829(분모 = 실제 기록 주 수, 최소 1·최대 8, `decisions.md` "근육 신선도 cold start")로 병합 `2fc41e22`, 사용자 승인.
  - 후속 작은 것 3건(12/18, #830 병합 `7b2c6a6a`, 사용자 승인): 통계 PR 줄 칩에 kg, 통계 "최고 e1RM" 카드·1RM 차트 종목 선택의 대문자 변환 제거, 1RM 차트 "52.5kg × 5" 칩을 `V2Chip`(유리)으로.
  - 통과: web typecheck·lint·lint:design·test:unit 271·test:a11y:contrast(14테마), core typecheck·test 805·lint:boundary, apps/api lint:boundary. [미확인] 빌드, E2E, 320/390px, iOS 실기기.
  - **남은 것 정리(12/18, #831 병합 `6ac99493`, 사용자 승인, 운영 배포)**: 결정과 버린 대안은 `decisions.md` 2026-12-18 "남은 것 정리".
    - 범위 밖이던 불투명 paper 8곳(캘린더 범위 선택, 대리 로그인 독, 목표 무게 칩, 비밀번호 찾기, 종목 선택 필드, 오버라이드, 기록 스켈레톤, 디자인 카탈로그)을 유리 토큰으로(불투명 값은 fallback으로 남김).
    - 대문자 라벨: CSS 26곳·인라인 3곳의 `text-transform: uppercase`와 자간을 `--v2-caps`·`--v2-caps-tracking`으로 감싸고 `:root:lang(ko)`에서 끈다. 한국어 화면의 "이 메 일"처럼 벌어진 자간도 같이 풀린다. 영어 화면은 그대로. #830의 통계 화면 인라인 처리는 이제 중복이지만 남겼다.
    - 종목 카탈로그 목록 `ExerciseCatalogContent`에 `"use no memo"`(컴파일러 제외 명시). 지금은 try/finally와 렌더 중 ref 읽기(`scrollMargin: listOffsetRef.current`) 때문에 우연히 컴파일되지 않을 뿐이라, 고치는 순간 #828 1번(PR 목록 빔)과 같은 증상이 날 수 있었다. 로컬 컴파일러로 지시어가 컴파일을 건너뛰는 것 확인.
    - 다크 삭제(danger) 보조 버튼: 유리 화면에서 빨강 바탕 섞기 라이트 8%·다크 16% + 빨강 테두리(`--v2-glass-primary-ring`). 다크 18%는 gruvbox-dark·kanagawa-wave에서 아이콘 3:1을 못 넘어 16%. `a11y-contrast-check.mjs`가 이 값과 hover·active까지 잰다(14테마 통과).
    - API 토큰 E2E 간헐 실패는 #822 수정 이후 nightly(브랜치 50078019674, main 예약 50163636162)에서 재발 없음. 변경 없음.
    - 남김: `set-editor-controls.tsx`의 `SwipeableSetRow`는 쓰는 곳 없는 죽은 코드. 로그인 화면 브랜드가 "IronGraph"(앱 이름은 Workout Log) — 의도 여부 사용자 확인 필요. `<html lang>`이 서버에서 "ko" 고정이라 영어 사용자는 첫 그림에서 대문자가 꺼진 채 보였다가 클라이언트에서 켜질 수 있다(추정, 미확인).
    - **nightly "REF5 홈 오늘 카드" 실패(12/18 조사, draft PR, 병합 승인 대기)**: 앱 버그. `getStatsCache`가 DB `stats_cache` 위에 프로세스 메모리 사본(90초)을 뒀는데, 무효화는 쓰기를 처리한 프로세스의 사본만 지웠다. nightly는 프록시 모드라 쓰기(플랜 생성·설정)는 apps/api, 홈 화면 렌더는 web이어서 web 사본이 가입 직후 빈 홈을 90초 냈다(테스트 대기는 20초). 로컬 임시 Postgres·prod 빌드·프록시 모드에서 HTTP로 재현: 가입 → `/` → 플랜 생성·설정 PATCH → `/`는 `totalPlans:0`, `/api/home`은 1, 95초 뒤 `/`도 1. 인프로세스 모드는 바로 1. 메모리 층을 지워 프록시 모드에서도 바로 1이 됐다. 결정은 `decisions.md` 2026-12-18 "통계 캐시 메모리 층 제거". [미확인] 브라우저 E2E(로컬에 Playwright 브라우저 없음, 설치 금지 — PR CI·다음 nightly로 확인), 운영 응답 시간 변화.
- **홈·운동 기록 기준 화면(12/17, #821 병합, 운영 배포)**: 승인된 시안대로 배경·카드 타일·판정창·홈 카드·기록 화면 제목/취소 위치를 바꿨다. 내용과 버린 대안은 `decisions.md` 2026-12-17 "홈·운동 기록 기준 화면". 배경·타일은 공통 스타일이라 모든 화면에 적용된다. 통과: lint·lint:design·typecheck·대비(14테마)·유닛(47+271)·E2E 81건(`glass-ui-layout`·`design-harmonization`, 로컬 dev, 설치된 Chrome). PR CI 통과. nightly(브랜치 실행 50032028827)는 270 통과·4 실패이고 `ref5-user-journey`는 통과. [미확인] iOS 실기기.
  - **홈 REF5 오늘 운동(12/18, 승인 후 구현, #823 병합 `c712ceda`, 운영 배포)**: 홈 오늘 카드가 REF5 세션 이름과 처방을 보인다. 시작 전이면 "지금 시작 기준" 미리보기(쓰기 없음), 시작했으면 동결 처방과 "이어서 하기", 기록이 있으면 기존 기록 표시. 결정과 버린 대안은 `decisions.md` 2026-12-18. 세션 시작 때 홈 캐시를 비우도록 `/generate`도 고쳤다(없으면 최대 90초 미리보기가 남음, E2E로 발견). 로컬 임시 Postgres·prod 빌드에서 `ref5-user-journey` 16건 통과, 홈 계산 10~25ms. [미확인] 운영 응답 시간, iOS 실기기. 다음: 새 홈 E2E가 다음 nightly에서 통과하는지 확인. 운영 주소는 `workout-log-two-bice.vercel.app`이다.
  - **운영 주소 오기 수정(12/18, #824 병합 `5477317f`)**: MCP 기본 접속 주소·OpenAPI `servers`·API 문서 `curl` 예시가 2026-08-26(#703·#704)부터 `workout-log-eight.vercel.app`(다른 앱, "Create Next App")을 가리켰다. 운영은 `workout-log-two-bice.vercel.app`. `WORKOUT_LOG_BASE_URL` 없이 MCP를 썼다면 PAT가 그쪽으로 갔으니 폐기·재발급할 것(사용자에게 안내함).
  - **320px 홈 카드 세션 이름 한 줄(12/18, agy 구현, #826 병합 `9d8016d0`, 운영 배포)**: 지시 문서 `docs/plans/2026-12-18-home-card-title-wrap.md`(승인 시안 C). 제목 줄을 `flexWrap`으로 바꿔 자리가 모자랄 때만 세트 수가 제목 아래로 내려간다. 검증: typecheck·lint·lint:design·유닛(47+271), 로컬 임시 Postgres·dev에서 E2E "REF5 홈 오늘 카드"가 바꾸기 전 실패(제목 52px, 기대 26px)·바꾼 뒤 통과, 320·390px 라이트·다크 캡처가 시안과 같음. 다음: nightly에서 새 홈 E2E(#823·#826)와 #825 화면이 통과하는지 확인.
  - 로컬 측정에서 운동 기록·종목 관리가 "Unauthorized"였던 것은 앱 버그가 아니다. 임시 환경에 `WORKOUT_API_ALLOW_ENV_AUTH=1`이 없어 apps/api 폴백이 닫혀 있었다(`apps/api/src/auth.ts` `localDevUserId`, `agent-reference.md` "env 폴백 비대칭"). 서버에서 직접 읽는 홈만 열렸다. 다음 로컬 측정 때 이 플래그를 넣는다.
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
- **글래스 UI 1~5차·시트·버튼 유리화(12/15~16, #797~#816 병합·운영 배포)**: 상세는 `docs/decisions.md` 2026-12-15~16 항목과 git 이력. 남은 [미확인]: iOS Safari 실기기, OS 투명도 줄이기 실토글, 세트 기록이 있는 운동 화면 렌더.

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
   - 남은 것([미확인], 서브에이전트 보고만): `.next/cache` CI 캐시, `eslint-config-next`·`@types/node`·`tsx` 버전 불일치, REF5 저장마다 전체 replay, `requireAuth` 세션 2회 조회, `auth_event_log`·만료 토큰 보존 정책 없음(`pruneExpiredApiTokens` 호출처 0건은 확인), 통계 메모리 캐시 인스턴스 로컬(12/18 메모리 층 제거, decisions.md), 로그인 속도 제한 폴백, `logAuthEvent` 빈 catch, 플랜 생성 시 템플릿 visibility 검사, Material Symbols FOUT, `revalidatePath("/workout/log")`.
   - 남은 것(확인): `apiMutate` 기본 전체 캐시 무효화(`web/src/lib/api.ts:429`), 통계 부트스트랩 직렬 await(`get-stats-page-bootstrap.ts:150,151,245`), 통계 클라이언트 폴백의 `/api/exercises?limit=200`(`use-stats-1rm-controller.ts:144`), core의 `test`·`lint:boundary` 스크립트가 POSIX 전용이라 Windows에서 `pnpm` 스크립트로 안 돈다(Git Bash에서 명령을 직접 실행).

## 막힌 점

- **운영 DB의 `public`·`dev` 54개 테이블에서 RLS가 꺼져 있다(정책 0건).** 2026-11-11 확인: `anon`·`authenticated`에 두 스키마 USAGE와 테이블 권한이 없어 Data API로는 읽히지 않고, 보안 어드바이저도 RLS 경고를 내지 않는다. 긴급은 아니고 방어 겹이 하나뿐인 상태다. 같은 어드바이저 경고: `guard_deleted_account_write`의 `search_path` 미고정, `pg_net`이 `public`에 설치됨.
- 에이전트는 운영 Supabase에 직접 쓸 수 없다(차단됨, 읽기 전용 조회만). 기록 정정은 앱 UI 또는 사용자가 실행하는 가드된 SQL.
- 9일 공백 뒤 정상/micro 선택 같은 질문에는 §19.4가 둘 다 허용하며, 지난번(2026-10-29)에는 정상(SQ H3 85 + PULL 집중)을 권고했다. 결정이 아니라 권고였다.

## 참고 (운영 환경)

- 호스팅·인증·경로·로컬 env 상세는 2026-11-05에 `AGENTS.md`에서 `docs/agent-reference.md`로 옮겼다.
- 세션 평가 Supabase 프로젝트: `edaoieuohxtqiyzcwnjj`(workout-log-prod), Dev 계정 필터는 AGENTS.md 함정 참조.
- 휴식 종료 Web Push(#755)는 서버 흔적이 거의 없다: `rest_push_schedule` 행은 claim/cancel 때 삭제, Vercel hobby는 런타임 로그 미보존. 확인 가능한 증거는 `pg_stat_user_tables`의 `public.rest_push_schedule` 누적 카운터(2026-10-29 기준 ins 44 / upd 8 / del 44)와 `net._http_response`(약 6시간 보존, 날씨 앱 cron `weather-push-check`는 같은 DB라 제외). "푸시가 안 옴" 보고는 먼저 PWA를 홈 화면에 다시 추가했는지(iOS 재설치 = 구독 소실)와 "휴식 끝 알림" 토글을 확인한다. 2026-10-29 사례가 그랬고, 화면 안내 추가는 사용자가 거절했다.
