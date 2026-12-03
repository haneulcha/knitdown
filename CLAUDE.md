# Knitdown — Knitting Pattern DSL

뜨개질 패턴 표기법을 위한 DSL. 텍스트 패턴을 파싱하여 AST로 변환하고, 코 수 일관성을 검증하며, 다양한 형식으로 렌더링한다.

## Tech Stack

- TypeScript (strict mode), Node.js, Vitest
- 외부 의존성 없음 — 파서(recursive descent), Result 타입, CLI 모두 직접 구현

## Architecture

```
텍스트 입력 → Lexer(Token[]) → Parser(AST) → Validator(Result) → Renderer(출력)
```

모든 핵심 로직은 순수 함수. 불변 데이터. `throw` 금지, `any` 금지. 에러는 `Result<T, E>`로 표현.

## 디렉토리 구조

```
src/
  domain/types.ts         — AST 타입 (StitchKind 21종, Stitch, Pattern, Token, Error 타입, PatternMetadata)
  domain/signatures.ts    — 스티치별 코 수 변화 (consumes/produces/delta)
  domain/colors.ts        — 배색 기본 팔레트, paletteOf
  domain/needle.ts        — 바늘 상태 모델 (되돌아뜨기 후 닿는 코 / 뒤에 남은 코)
  parser/lexer.ts         — 토크나이저: string → Token[]
  parser/parser.ts        — Recursive descent parser: Token[] → AST
  parser/metadata.ts      — 메타데이터 헤더 파서 (--- YAML-like ---)
  validator/result.ts     — Result<T,E> 모나드 (ok, err, map, flatMap, collect)
  validator/validate.ts   — validateStitch, validateRow, validateBlock
  validator/format.ts     — 에러 메시지 포매터 (한국어/영어)
  renderer/text.ts        — 텍스트 렌더러 (short/prose × ko/en)
  renderer/stats.ts       — 통계 렌더러
  renderer/layout.ts      — 차트 배치 모델 (겉면 기준 셀 위치)
  renderer/svg.ts         — SVG 차트 렌더러 (layout을 기호로 그림)
  renderer/symbols/       — 기호 스타일 시스템 (standard, jis, fabric 편물 미리보기)
  cli.ts                  — CLI 진입점 (validate, render, stats, help)
  index.ts                — Public API barrel export
web/                      — 브라우저 에디터 (Vite, index.html + main.ts, 코어를 그대로 import)
scripts/check-web.mjs     — 웹 에디터 E2E 점검 (Vite 서버 + headless Chrome, CDP로 조작)
.github/workflows/pages.yml — main push 시 테스트·타입 체크 후 웹 에디터를 GitHub Pages에 배포
tests/                    — Vitest 테스트 (272개)
examples/                 — 예제 .knit 파일 (리브 비니, 양말 뒤꿈치, 레이스 패널 등 실제 도안 포함)
demo.ts                   — 전체 파이프라인 데모
run.ts                    — 간단한 파일 실행 스크립트
```

## 설계 원칙

- **함수형**: 순수 함수, 불변 데이터, 합성
- **Result 타입**: 예외 대신 `Result<T, E>`로 에러를 명시적으로 표현
- **에러 수집**: 검증 시 가능한 한 모든 에러를 수집해서 반환 (`ValidationError[]`)
- **타입 안전성**: `any` 금지, 제네릭과 discriminated union 활용
- **테스트 우선**: TDD로 구현
- **데이터 주도**: SVG 기호를 SymbolSet 레코드로 관리, 새 스타일 추가 용이

## 명령어

```bash
npm test          # 테스트 실행
npm run build     # TypeScript 컴파일
npx tsx demo.ts   # 데모 실행

# CLI
npx tsx src/cli.ts validate <file> [--en]
npx tsx src/cli.ts render <file> [--format text|prose|chart|jis|fabric] [--out <file>] [--en]
npx tsx src/cli.ts stats <file> [--en]
npx tsx src/cli.ts help

# 웹 에디터
npm run web                   # 개발 서버
npm run web:build             # 정적 빌드 (web/dist)
npx tsc --noEmit -p web       # 웹 타입 체크
npm run test:web              # 웹 에디터 브라우저 점검 (headless Chrome, scripts/check-web.mjs)
```

## 알려진 제약

- 차트는 겉면 기준 (`renderer/layout.ts`): RS 단은 오른쪽→왼쪽, WS 단은 왼쪽→오른쪽, WS에서 뜬 코는 겉에서 보이는 모양으로 표시
- SVG 차트는 가장 긴 단 기준으로 폭을 잡고 모든 단을 왼쪽 정렬 — "no stitch" 칸으로 실제 편물 모양을 그리지는 않음
- JIS 기호 세트에서 m1l/m1r은 동일 기호 사용 (JIS 관례)

## GitHub

https://github.com/haneulcha/knitdown
