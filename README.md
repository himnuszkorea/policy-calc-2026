# 2026 제도 계산기 (policy-calc-2026)

2026년에 신설·개편된 제도 5종을 공식 기준으로 계산하는 **정적 웹앱**입니다. 빌드 도구·프레임워크·서버 DB 없이
HTML/CSS/바닐라 JS로만 동작하고, 계산은 전부 브라우저 안에서 끝납니다. Vercel과 GitHub Pages 어디에나 그대로 올릴 수 있습니다.

- 페이지 6개(허브 1 + 계산기 5), 총 129KB 내외
- 계산 로직 단위 검증 75건 + 화면 통합 검증 5건 통과
- 모든 기준값에 공식 출처·기준일 표기, 각 페이지 하단 300~500자 해설

## 페이지

| 경로 | 제목 | 핵심 계산 |
| --- | --- | --- |
| `/` | 2026 제도 계산기(허브) | 2026년 변경 요약 표 |
| `/calc/youth-savings/` | 청년미래적금 계산기 | 만기 수령액, 기여금 6%·12% 판정, 자격 체크 |
| `/calc/child-allowance/` | 아동수당 계산기 | 9세 미만, 지역 추가지급 167개 시·군·구 자동 판정 |
| `/calc/parental-leave/` | 육아휴직급여 계산기 | 월별 상한, 6+6, 한부모, 육아기 단축급여 |
| `/calc/youth-rent/` | 청년월세 지원금 계산기 | 중위 60%/100%·재산 기준 자격 진단, 480만원 한도 |
| `/calc/insurance/` | 2026 4대보험료 계산기 | 2025년 대비 근로자 부담 증가액 |

## 구성

| 파일 | 내용 |
| --- | --- |
| `index.html`, `calc/*/index.html` | 화면. 계산기마다 독립 URL(디렉터리 인덱스) |
| `assets/style.css` | 공통 스타일(모바일 우선, 다크모드 미지원) |
| `assets/core.js` | 계산 핵심 — 순수 함수, 브라우저 `window.PolicyCalc2026` / Node `module.exports` |
| `assets/app.js` | 화면 조작(폼 → core → 결과 렌더) |
| `sitemap.xml`, `robots.txt` | `tools/build.py`가 `SITE_URL` 기준으로 생성 |
| `tools/test.py` · `tools/test.js` | 계산 로직 검증(공식 예시 대조) |
| `tools/domtest.py` | 실제 HTML 입력값 + app.js 실행 통합 검증 |
| `tools/build.py` | 검증 → 사이트맵 생성 → `dist/` 조립 |
| `vercel.json` | Vercel 정적 배포 설정(trailingSlash, 캐시·보안 헤더) |

## 실행과 검증

```bash
python3 tools/test.py      # 계산 로직 75건 (quickjs 필요: pip3 install quickjs)
python3 tools/domtest.py   # 페이지 + 스크립트 통합 5건
python3 tools/build.py     # 메타·링크·태그·JSON-LD 검증 + sitemap + dist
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

- 광고 자리는 각 페이지 본문 중간(`div.ad-slot`)과 계산기 아래에 있습니다. 승인 후 애드센스 코드로 교체하면 됩니다.
- 계산기와 해설 사이(첫 번째 슬롯)는 스크롤 없이 보이는 위치라 노출은 좋지만, 결과를 가리지 않도록 높이를 96px 이상으로 두었습니다.
- 정책상 **계산 결과 화면 안에는 광고를 넣지 않았습니다**(오클릭 유도로 보일 수 있는 배치 회피).
- `ads.txt`는 애드센스에서 발급받은 줄을 그대로 루트에 추가하세요.

## 수치를 갱신할 때

1. `assets/core.js` 상단의 상수(중위소득, 요율, 상한, 기여금 비율)를 고친다.
2. `tools/test.js`에 새 공식 예시를 추가하고 `python3 tools/test.py`로 확인한다.
3. 해당 페이지 해설·표·기준일(`span.updated`)과 `tools/build.py`의 `TODAY`를 함께 고친다.
4. `python3 tools/build.py` → 배포.

## 확인하지 못했거나 확정되지 않은 것 (화면에도 표시)

- 청년미래적금 2027년 예산안(우대형 15%, 지방 중소기업 25%, 가입대상 확대) — 국회 심의 중, 미반영
- 청년월세 2027년 모집 소득기준 완화(중위 60%→100%) — 정부 계획 단계, 미반영
- 아동수당 인구감소지역 지역사랑상품권 +1만원 — 지자체 조례에 따라 시행 여부가 달라짐
- 청년월세 소득 심사는 건강보험료 기반 소득평가액이라 근로·사업소득 30% 공제만 반영한 근사치
- 4대보험 계산은 근로자 부담분만(소득세·지방소득세, 사업주 부담 제외)

## 면책

이 사이트는 정부 기관이 아니며 신청을 대신하지 않습니다. 계산 결과는 공개된 공식 기준으로 만든 참고값이고,
소득·재산 심사, 금융기관 금리, 지자체 조례에 따라 실제 금액과 자격은 달라질 수 있습니다.
