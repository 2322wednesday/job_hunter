# Job Hunter

출퇴근길에 한 손으로 푸는 채용 시험 연습 웹앱이에요. 휴대폰 홈 화면에 추가해서 써요.

- **인적성** (GSAT · SKCT): 시험 한 회분이 아니라 유형별로 5~20문제씩. 풀자마자 해설, 틀린 문제는 1·3·7·14일 뒤에 다시.
  연습장, 목표 시간, 오답 노트, 인쇄된 모의고사의 실전 모드도 있어요.
- **역량검사 게임 9종**: 도형 순서 기억하기, 약속 정하기, 고양이 술래잡기, 가위바위보, 숫자 누르기, 개수 비교하기,
  도형 회전하기, 길 만들기, 마법약 만들기. 연습과 실전 길이로.
- **알파벳 순서**: Q는 몇 번째? 17번째 글자는? 객관식과 직접 입력, 60초 도전.
- **Hamchiz**: 문제를 풀면 간식을 먹고 자라는 픽셀 햄스터.

기록은 휴대폰 안에만 저장돼요. 서버도 광고도 없어요.

## 휴대폰에 설치

1. 아이폰은 Safari, 안드로이드는 Chrome으로 <https://2322wednesday.github.io/job_hunter/>를 열어요.
2. 아이폰은 앱이 알려 주는 대로 **홈 화면에 추가**해요. 안드로이드는 오른쪽 위 **⋮**에서 **설치 및 바로가기 만들기**
   (예전 Chrome은 **홈 화면에 추가**)를 골라요.
3. 홈 화면의 아이콘으로 열어요. 한 번 열고 나면 인터넷이 없어도 돼요.

## 문제팩

앱에는 직접 만든 맛보기 문제만 들어 있어요. 시중 교재의 문제는 저작물이라 이 저장소에도, 앱에도 없어요.
본인이 가진 교재로 문제팩(`.jhpack`)을 만들어 두면 앱의 **나 → 문제팩**에서 파일로 가져오거나, 본인만 볼 수 있는
비공개 GitHub 저장소에서 읽기 전용 토큰으로 받을 수 있어요. 만드는 방법: [docs/EXTRACTION.md](docs/EXTRACTION.md).

## 개발

Node 24(24.15 이상)가 필요해요.

```bash
npm install
npm run dev      # 개발 서버
npm test         # 단위 테스트
npm run build    # 검사 + 타입 + 번들
```

`main`에 올리면 GitHub Pages로 배포돼요. 새 저장소라면 먼저 GitHub의 **Settings → Pages → Source**를 **GitHub Actions**로
바꿔 주세요. 구조와 규칙은 [docs/SPEC.md](docs/SPEC.md), 게임은
[docs/GAMES.md](docs/GAMES.md)에 있어요.

비공식 연습 앱이에요. 실제 시험을 만드는 회사와 관계가 없고, 실제 역량검사와 인적성 시험은 PC에서 치러요.
글꼴: [Galmuri](https://github.com/quiple/galmuri) (SIL Open Font License 1.1). 함께 쓰는 패키지의 라이선스는 빌드할 때
`dist/licenses.md`에 모이고, 오프라인 기능에 쓰인 코드의 라이선스는 [public/licenses-sw.md](public/licenses-sw.md)에 있어요.
