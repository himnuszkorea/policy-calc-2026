# 2026 제도 계산기 (policy-calc-2026)

2026년에 신설·개편된 제도 5종을 공식 기준으로 계산하는 **정적 웹앱**입니다. 빌드 도구·프레임워크·서버 DB 없이
HTML/CSS/바닐라 JS로만 동작하고, 계산은 전부 브라우저 안에서 끝납니다. Vercel과 GitHub Pages 어디에나 그대로 올릴 수 있습니다.

- 페이지 7개(허브 1 + 계산기 5 + 개인정보처리방침 1), 총 210KB 내외
- 계산 로직 단위 검증 109건 + 화면 통합 검증 9건 통과
- 모든 기준값에 공식 출처·기준일(2026-12-14) 표기, 각 페이지 하단 해설
- 청년미래적금은 2026년 기준 / 2027년 개편 확정 기준을 전환·비교, 4대보험은 2025·2026·2027년 1월 비교

## 페이지

| 경로 | 제목 | 핵심 계산 |
| --- | --- | --- |
| `/` | 2026 제도 계산기(허브) | 2026년 변경 요약 표 |
| `/calc/youth-savings/` | 청년미래적금 계산기 | 만기 수령액, 기여금 6%·15%·25% 판정, 2026/2027 기준 비교 |
| `/calc/child-allowance/` | 아동수당 계산기 | 9세 미만, 지역 추가지급 167개 시·군·구 자동 판정 |
| `/calc/parental-leave/` | 육아휴직급여 계산기 | 월별 상한, 6+6, 한부모, 육아기 단축급여 |
| `/calc/youth-rent/` | 청년월세 지원금 계산기 | 중위 60%/100%·재산 기준 자격 진단, 480만원 한도 |
| `/calc/insurance/` | 2026·2027 4대보험료 계산기 | 2025·2026·2027년 1월 근로자 부담 비교 |
| `/privacy/` | 개인정보처리방침·사이트 안내 | 처리 방침, 계산 결과의 한계·면책, 문의 |

## 구성

| 파일 | 내용 |
| --- | --- |
| `index.html`, `calc/*/index.html` | 화면. 계산기마다 독립 URL(디렉터리 인덱스) |
| `assets/style.css` | 공통 스타일(모바일 우선, 다크모드 미지원) |
| `assets/core.js` | 계산 핵심 — 순수 함수, 브라우저 `window.PolicyCalc2026` / Node `module.exports` |
| `assets/app.js` | 화면 조작(폼 → core → 결과 렌더) |
| `sitemap.xml`, `robots.txt` | `tools/build.py`가 `SITE_URL` 기준으로 생성 |
| `og-image.png` | 소셜 공유 이미지(1200×630). `tools/make-og.py`로 재생성 |
| `tools/test.py` · `tools/test.js` | 계산 로직 검증(공식 예시 대조) |
| `tools/domtest.py` | 실제 HTML 입력값 + app.js 실행 통합 검증(선택값 전환 케이스 포함) |
| `tools/make-og.py` | OG 이미지 생성(Pillow + Noto Sans CJK KR) |
| `tools/build.py` | 검증 → 사이트맵 생성 → `dist/` 조립 |
| `vercel.json` | Vercel 정적 배포 설정(trailingSlash, 캐시·보안 헤더) |

## 실행과 검증

```bash
python3 tools/test.py      # 계산 로직 109건 (quickjs 필요: pip3 install quickjs)
python3 tools/domtest.py   # 페이지 + 스크립트 통합 9건
python3 tools/build.py     # 메타·링크·태그·JSON-LD 검증 + sitemap + dist
python3 tools/make-og.py   # og-image.png 재생성(선택)
```

`build.py`는 다음을 확인하고 하나라도 어긋나면 종료코드 1로 멈춥니다.
제목·설명·canonical·og:url·h1·viewport, 내부 링크 대상 존재, 태그 짝, JSON-LD 파싱, app.js가 찾는 id 존재, 사이트맵 등록.

## 배포

### Vercel (권장)

```bash
# 저장소 루트를 그대로 올린다. 빌드 단계 없음(Output = 루트)
vercel --prod
```

- 프로젝트 이름을 `policy-calc-2026`으로 만들면 기본 주소가 `https://policy-calc-2026.vercel.app`이 되어
  HTML에 넣어 둔 canonical/og:url과 일치합니다.
- 다른 주소를 쓸 경우 아래처럼 `SITE_URL`을 지정해 다시 빌드하고 **`dist/`를 배포**하세요.

### GitHub Pages

```bash
SITE_URL=https://himnuszkorea.github.io/policy-calc-2026 python3 tools/build.py
# dist/ 내용을 gh-pages 브랜치(또는 /docs)로 올린다
```

- 프로젝트 사이트(`/policy-calc-2026/`)에서는 `robots.txt`가 하위 경로에 있으면 무시됩니다.
  robots 규칙이 필요하면 도메인 루트 저장소(`himnuszkorea.github.io`)의 `robots.txt`에 사이트맵 주소를 추가하고,
  Search Console·네이버 서치어드바이저에 사이트맵을 직접 제출하세요.
- 내부 링크는 모두 상대 경로라 루트·하위 경로 배포에 모두 대응합니다. canonical·og:url만 `SITE_URL` 치환 대상입니다.

## 애드센스 배치

- 광고 자리(`div.ad-slot`)는 지금 **`display:none`으로 숨겨져 있습니다**. 애드센스 코드를 넣을 때 해당 요소에 `data-filled="1"`을 주면 보입니다.
- 광고를 넣은 뒤에는 계산 결과를 가리지 않는지 확인하세요. 정책상 **계산 결과 화면 안에는 광고를 넣지 않았습니다**(오클릭 유도로 보일 수 있는 배치 회피).
- 광고·분석 도구를 도입하면 `/privacy/`의 개인정보처리방침(쿠키·맞춤형 광고 안내)을 먼저 갱신하세요.
- `ads.txt`는 애드센스에서 발급받은 줄을 그대로 루트에 추가하세요.

## 수치를 갱신할 때

1. `assets/core.js` 상단의 상수(중위소득, 요율, 상한, 기여금 비율)를 고친다.
2. `tools/test.js`에 새 공식 예시를 추가하고 `python3 tools/test.py`로 확인한다.
3. 해당 페이지 해설·표·기준일(`span.updated`)과 `tools/build.py`의 `TODAY`를 함께 고친다.
4. `python3 tools/build.py` → 배포.

## 확인하지 못했거나 확정되지 않은 것 (화면에도 표시)

- 청년미래적금 3차 모집 일정, 우대형 15%·지방 중소기업 25%의 소득·재직·지역 요건 — 시행령·모집공고 전
- 청년월세 2027년 세부 기준(원가구 140%, 신청 3월, 18세 적용 방식) — 사업(안) 단계
- 아동수당 인구감소지역 지역사랑상품권 +1만원 — 지자체 조례에 따라 시행 여부가 달라짐
- 청년월세 소득 심사는 건강보험료 기반 소득평가액이라 근로·사업소득 30% 공제만 반영한 근사치
- 4대보험 계산은 근로자 부담분만(소득세·지방소득세, 사업주 부담 제외). 장기요양 13.90%는 대통령령 개정 진행 중
- 국민연금 기준소득월액 2027.7. 이후 상·하한 — 미고시

## 면책

이 사이트는 정부 기관이 아니며 신청을 대신하지 않습니다. 계산 결과는 공개된 공식 기준으로 만든 참고값이고,
소득·재산 심사, 금융기관 금리, 지자체 조례에 따라 실제 금액과 자격은 달라질 수 있습니다.
