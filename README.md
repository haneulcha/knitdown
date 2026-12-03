# Knitdown

Markdown처럼, 뜨개질 도안을 텍스트로 쓰면 차트·줄글·편물 미리보기로 바꿔 주는 도구입니다.

**웹 에디터:** https://haneulcha.github.io/knitdown/

뜨개질 패턴을 위한 DSL(Domain-Specific Language). 텍스트로 작성한 뜨개질 패턴을 파싱하고, 코 수 일관성을 검증하며, 다양한 형식으로 변환합니다.

## 설치

```bash
git clone https://github.com/haneulcha/knitdown.git
cd knitdown
npm install
```

## 빠른 시작

`.knit` 파일을 만들고:

```
---
name: 2x2 리브
cast-on: 20
---
Row 1 (RS): *k2, p2* x5
Row 2 (WS): *p2, k2* x5
```

CLI로 실행:

```bash
# 패턴 검증
npx tsx src/cli.ts validate my-pattern.knit

# 한국어 줄글로 변환
npx tsx src/cli.ts render my-pattern.knit --format prose

# SVG 차트 생성
npx tsx src/cli.ts render my-pattern.knit --format chart --out chart.svg
```

## CLI 명령어

### validate — 패턴 검증

```bash
npx tsx src/cli.ts validate <file> [--en]
```

패턴의 코 수 일관성을 검사합니다. 유효하면 코 수와 행 수를 표시하고, 문제가 있으면 위치와 함께 에러 메시지를 출력합니다.

```
$ npx tsx src/cli.ts validate examples/rib-scarf.knit
✓ 패턴이 유효합니다 (20코, 2행)
```

### render — 렌더링

```bash
npx tsx src/cli.ts render <file> [--format <fmt>] [--out <file>] [--en]
```

| 포맷 | 설명 | 출력 |
|------|------|------|
| `text` | 약어 텍스트 (기본) | 터미널 |
| `prose` | 자연어 줄글 | 터미널 |
| `chart` | SVG 차트 (국제 표준) | `--out` 또는 stdout |
| `jis` | SVG 차트 (일본식) | `--out` 또는 stdout |
| `fabric` | SVG 편물 미리보기 (겉면에서 본 모습) | `--out` 또는 stdout |

```bash
# 한국어 텍스트 (기본)
npx tsx src/cli.ts render examples/rib-scarf.knit

# 영어 줄글
npx tsx src/cli.ts render examples/rib-scarf.knit --format prose --en

# 국제 표준 SVG 차트
npx tsx src/cli.ts render examples/rib-scarf.knit --format chart --out chart.svg

# 일본식 SVG 차트
npx tsx src/cli.ts render examples/rib-scarf.knit --format jis --out chart-jis.svg
```

### stats — 통계

```bash
npx tsx src/cli.ts stats <file> [--en]
```

```
$ npx tsx src/cli.ts stats examples/rib-scarf.knit
패턴: 2x2 리브 스카프
총 2행, 40코
  knit: 20
  purl: 20
```

### help — 도움말

```bash
npx tsx src/cli.ts help
```

## 예제

`examples/`에 실제 도안을 옮긴 예제가 있습니다.

- `ribbed-hat.knit`: 원형 리브 비니 (단 범위, `to end`, 크라운 줄이기)
- `sock-heel.knit`: 양말 뒤꿈치 (`rep rows`, 걸러뜨기, 되돌아뜨기로 뒤꿈치 돌리기)
- `lace-panel.knit`: 레이스 패널 (걸기코, `s2kp`, `k3tog`, `sssk`, 꼬아뜨기)

## 웹 에디터

```bash
npm run web          # 개발 서버 (http://localhost:5173)
npm run web:build    # 정적 빌드 → web/dist/
```

패턴을 입력하면 바로 검증하고 옆에 차트와 글을 보여줍니다.

- 차트: 표준 / JIS / 편물 미리보기, 크기 1×–3×
- 글: 줄글 / 약식, 한국어 / English
- 구문 강조, 에러가 난 단을 에디터에서 밑줄로 표시
- SVG 저장, 인쇄 / PDF, 링크 복사 (패턴이 URL에 담김)
- 헤더에 `gauge:`가 있으면 예상 완성 크기 표시

## DSL 문법

### 패턴 파일 (.knit)

```
---
name: 패턴 이름
cast-on: 20
gauge: 20sts x 28rows / 10cm
yarn: 4ply wool
---
// 주석
Row 1 (RS): k2, p2, *k2, p2* x4
Row 2 (WS): *p2, k2* x5
```

- `---`로 감싼 메타데이터 헤더 (선택, 있으면 `cast-on`은 헤더 또는 `CO` 줄 중 한 곳에 필수)
- `CO 20` (또는 `Cast on 20`) — 첫 단 앞에 한 번, 헤더 없이도 코 수 지정. 헤더 `cast-on`과 동시에 쓰면 에러
- `//`로 시작하는 줄 주석
- `Row N (RS|WS):` 행 헤더

### 스티치 표기

| 표기 | 의미 | 코 수 변화 |
|------|------|-----------|
| `k` / `kN` | 겉뜨기 | ±0 |
| `p` / `pN` | 안뜨기 | ±0 |
| `yo` | 걸기코 | +1 |
| `k2tog` | 오른코 줄이기 | -1 |
| `ssk` | 왼코 줄이기 | -1 |
| `kfb` | 앞뒤 겉뜨기 | +1 |
| `sl` / `slN` | 걸러뜨기 | ±0 |
| `C{N}F` / `C{N}B` | 케이블 | ±0 |
| `m1l` | 왼쪽 늘리기 | +1 |
| `m1r` | 오른쪽 늘리기 | +1 |
| `p2tog` | 안뜨기 오른코 줄이기 | -1 |
| `ssp` | 안뜨기 왼코 줄이기 | -1 |
| `sk2p` | 중앙 줄이기 (3코→1코) | -2 |
| `bo` / `boN` | 코 마무리 | -1 |
| `pu` / `puN` | 코 줍기 | +1 |
| `MB` | 방울뜨기 | ±0 |
| `k3tog` | 오른코 3코 모아뜨기 | -2 |
| `sssk` | 왼코 3코 모아뜨기 | -2 |
| `s2kp` | 중심 3코 모아뜨기 | -2 |
| `k1tbl` / `kNtbl` | 겉 꼬아뜨기 | ±0 |
| `p1tbl` / `pNtbl` | 안 꼬아뜨기 | ±0 |

**코 마무리 관례:** 코 마무리 후 오른쪽 바늘에 남는 1코는 다음 지시의 첫 코로 셉니다. 6코에서 2코를 마무리하고 나머지를 뜨려면 `bo2, k4`로 씁니다 (`k4`는 남은 1코 + 3코). `bo2, k3`은 1코가 남아 에러가 납니다.

### 끝까지 (to end)

`k to end`, `*k2, p2* to end`처럼 쓰면 남은 코 수에 맞춰 반복 횟수를 계산합니다. 단마다 실제로 바늘에 있는 코 수(되돌아뜨기 포함)를 기준으로 하므로, 크라운 줄이기처럼 단마다 코 수가 줄어도 맞게 풀립니다. 나누어 떨어지지 않으면 어느 단인지 알려 주는 에러가 납니다.

### 단 범위

`Rows 3-10:`, `Rnds 13-50:`처럼 같은 단을 여러 번 쓸 수 있습니다. 평면뜨기에서 `(RS)`/`(WS)`를 생략하면 홀수 단은 겉면, 짝수 단은 안면으로 봅니다.

앞에서 쓴 단을 반복하려면 `Rows 3-28: rep rows 1-2`처럼 씁니다. 3단은 1단, 4단은 2단, 5단은 다시 1단을 따릅니다.

### 원형뜨기 (rounds)

`Rnd N:`으로 쓰면 모든 단을 겉면에서 뜬 것으로 봅니다. 차트는 매 단 오른쪽→왼쪽으로 그리고, 안뜨기를 뒤집지 않습니다.

```
CO 8
Rnd 1: *k2, p2* x2
```

### 되돌아뜨기 (short rows)

단 끝에 `w&t`(감아서 돌리기) 또는 `turn`을 쓰면 남은 코를 뜨지 않고 돌립니다. 돌린 단의 남은 코는 다음 단에서 닿지 않고, 그 다음 단부터 다시 닿습니다. 검증과 차트 모두 이 규칙을 따릅니다.

```
CO 10
Row 1 (RS): k6, w&t
Row 2 (WS): p4, w&t
Row 3 (RS): k8
Row 4 (WS): p10
```

### 배색 (colorwork)

스티치 뒤에 `@` + 색 글자를 붙입니다. 팔레트는 헤더의 `colors:`로 정하고, 없으면 기본 팔레트(A 아이보리, B 와인, C 블루, D 그린)를 씁니다. 색 값은 `#rgb` 또는 `#rrggbb`만 받습니다.

```
---
cast-on: 4
colors: A=#f2e8d5, B=#8b1e3f
---
Row 1 (RS): *k1@B, k1@A* x2
```

### 반복

```
*k2, p2* x5        — 겉2, 안2를 5번 반복
*k2, *p1, yo* x2* x3  — 중첩 반복 가능
```

## 출력 예시

### 텍스트 (short)

```
Cast on: 20코
Row 1 (RS): (겉뜨기 2코, 안뜨기 2코) × 5회
Row 2 (WS): (안뜨기 2코, 겉뜨기 2코) × 5회
```

### 줄글 (prose)

```
20코를 만듭니다.
1단 (겉면): 겉뜨기 2코, 안뜨기 2코를 5번 반복합니다.
2단 (안면): 안뜨기 2코, 겉뜨기 2코를 5번 반복합니다.
```

## 개발

```bash
npm test          # 테스트 실행 (272개)
npm run test:web  # 웹 에디터를 headless Chrome으로 점검 (Chrome 필요, CHROME_PATH로 경로 지정)
npm run build     # TypeScript 컴파일
npx tsx demo.ts   # 데모 실행
```

## 기술 스택

- TypeScript (strict mode), Node.js, Vitest
- 외부 의존성 없음 — 파서, Result 타입, CLI 모두 직접 구현
- 함수형 프로그래밍: 순수 함수, 불변 데이터, `throw` 금지, `any` 금지

## 라이선스

MIT
