# StayFlow

[제주 숙소 예약 데모 열기](https://starzzangna.github.io/stayflow/) · [검증 및 배포 내역](https://github.com/starzzangna/stayflow/actions/workflows/pages.yml)

제주 숙소 12곳의 객실 36개를 검색하고 최대 3개까지 비교한 뒤 모의 예약하는 React · TypeScript 프로젝트입니다. 검색 결과에서 확인한 요금과 확정 금액이 달라졌을 때, 마지막 객실에 요청이 몰릴 때, 저장 후 응답이 끊겼을 때의 사용자 경험을 다룹니다.

[설계 결정](docs/architecture.md) · [검증 결과와 측정 방법](docs/verification.md) · [모바일 화면](docs/screenshots/mobile.png) · [사진과 사용 자산](docs/assets.md)

![제주의 숙소를 날짜와 인원으로 검색하고 1박 평균과 전체 요금을 확인하는 화면](docs/screenshots/desktop.png)

## 직접 확인하기

1. **검색과 복원** — 여행지를 서귀포·중문으로 선택하고 숙소 검색을 누릅니다. 호텔 필터를 켜고 목록 보기로 바꾼 뒤 새로고침하면 같은 조건으로 2곳이 표시됩니다. 기본 일정에 기존 예약이 없는 경우입니다.
2. **객실 비교** — 두 카드에서 비교 담기를 선택하고 객실 비교를 엽니다. 침대, 정원, 조식, 취소 조건, 1박 평균과 총액을 확인한 뒤 한 객실의 예약을 선택합니다.
3. **요금 재확인** — 예약 시나리오를 가격 변경으로 바꾸고 일정을 확인한 뒤 모의 예약 확정을 누릅니다. 객실당 15,000원이 인상됩니다. 변경된 금액을 수락하거나 객실 선택으로 돌아갈 수 있습니다.
4. **응답 유실 복구** — 새 예약에서 저장 후 응답 유실을 선택합니다. 확정 후 예약 결과 확인을 누르면 기존 예약 한 건을 찾습니다. 예약 내역에서 취소한 뒤 같은 날짜의 재고를 다시 확인할 수 있습니다.

## 구현과 검증

- **예약 신뢰성** — 날짜별 재고와 최종 견적을 제출 직전에 다시 계산합니다. IndexedDB 트랜잭션을 적용하고 Chrome의 두 탭에서 마지막 1실을 동시에 요청해 1건 확정과 1건 품절을 확인했습니다.
- **모바일 사진 최적화** — 화면에 맞는 WebP를 제공해 390px, DPR 1의 첫 진입 사진 5장 응답 본문 합계를 736,108바이트에서 173,682바이트로 76.4% 줄였습니다. [측정 원본](docs/image-samples.json)
- **접근성** — [Forma UI](https://github.com/starzzangna/forma-ui)의 컴포넌트 8종을 사용합니다. 키보드 조작, 초점 복원, 로딩·오류·빈 결과와 대화상자를 Playwright와 axe로 점검합니다.

## 로컬 실행

Node.js 24 이상과 pnpm 11.25.0을 사용합니다. Forma UI 패키지는 저장소에 포함되어 있습니다. API 키와 필수 환경 변수는 없습니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[개발 서버](http://127.0.0.1:4330/)는 4330번 포트를 사용합니다. 빌드한 화면은 `pnpm build` 후 `pnpm preview`로 [4331번 포트](http://127.0.0.1:4331/)에서 확인합니다. Web Crypto와 IndexedDB를 사용하므로 localhost, 루프백 주소 또는 HTTPS에서 실행해 주세요.

```sh
pnpm verify
```

위 명령은 린트, 타입 검사, 단위 테스트, 빌드, 브라우저 테스트를 순서대로 실행합니다. 4332번 포트를 비워 두고 Chrome을 설치해 주세요. 대안으로 `pnpm exec playwright install chromium` 실행 후 PowerShell에서 `$env:BROWSER_CHANNEL='chromium'`을 설정할 수 있습니다. 검증에 사용한 브라우저는 Chrome입니다.

## 검증과 배포

[GitHub Actions](.github/workflows/pages.yml)에서 의존성을 잠금 파일 기준으로 설치하고 Chromium으로 전체 검증을 실행합니다. 풀 리퀘스트는 검증까지만 수행합니다. main 브랜치의 검증이 성공하면 dist 폴더를 GitHub Pages에 배포합니다. 저장소의 Pages 소스는 GitHub Actions로 지정합니다.

## 데모 범위

숙소 정보, 평점, 요금, 재고 및 통신 장애는 가상입니다. 외부 숙소 API와 결제 서비스는 연결하지 않았습니다. 개인정보를 입력받지 않습니다. 찜과 모의 예약은 해당 브라우저의 사이트 저장소에서만 유지됩니다. 모든 모의 예약은 취소할 수 있으며 환불이나 위약금은 계산하지 않습니다. 다른 기기 간 동기화와 실제 거래의 재고 보장은 서버 연동이 필요합니다.
