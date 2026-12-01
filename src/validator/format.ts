import type { ValidationError, LexerError, ParseError, MetadataError } from '../domain/types.js'

type Locale = 'ko' | 'en'

export function formatValidationError(error: ValidationError, locale: Locale): string {
  switch (error.kind) {
    case 'insufficient-stitches':
      return locale === 'ko'
        ? `${error.location.row}단 ${error.location.position}번째 위치: ${error.needed}코가 필요하지만 ${error.available}코만 남아있습니다`
        : `Row ${error.location.row}, position ${error.location.position}: needs ${error.needed} ${error.needed === 1 ? 'stitch' : 'stitches'} but only ${error.available} available`
    case 'count-mismatch': {
      const message = locale === 'ko'
        ? `${error.row}단: ${error.expected}코 중 ${error.actual}코만 떴습니다 (${error.expected - error.actual}코 남음)`
        : `Row ${error.row}: worked ${error.actual} of ${error.expected} stitches (${error.expected - error.actual} left unworked)`
      if (!error.afterBindOff) return message
      return locale === 'ko'
        ? `${message}. 코 마무리 후 오른쪽 바늘에 남은 1코는 다음 지시의 첫 코로 셉니다`
        : `${message}. After a bind-off, the stitch left on the right needle counts as the first stitch of the next instruction`
    }
  }
}

export function formatValidSummary(stitches: number, rows: number, locale: Locale): string {
  return locale === 'ko'
    ? `✓ 패턴이 유효합니다 (${stitches}코, ${rows}행)`
    : `✓ Pattern is valid (${stitches} sts, ${rows} ${rows === 1 ? 'row' : 'rows'})`
}

export function formatValidationErrors(errors: ValidationError[], locale: Locale): string {
  return errors.map((e) => formatValidationError(e, locale)).join('\n')
}

export function formatLexerError(error: LexerError, locale: Locale): string {
  return locale === 'ko'
    ? `${error.line}번째 줄, 위치 ${error.position}: ${error.message}`
    : `Line ${error.line}, position ${error.position}: ${error.message}`
}

export function formatParseError(error: ParseError, locale: Locale): string {
  return locale === 'ko'
    ? `파싱 오류: ${error.message}`
    : `Parse error: ${error.message}`
}

export function formatMetadataError(error: MetadataError, locale: Locale): string {
  return locale === 'ko'
    ? `메타데이터 ${error.line}번째 줄: ${error.message}`
    : `Metadata line ${error.line}: ${error.message}`
}
