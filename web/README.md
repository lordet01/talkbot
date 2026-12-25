# 도란이 웹앱

[외부 테스트 페이지](https://manufacturer-whereas-introduction-hero.trycloudflare.com)는 node1.gpu의 도란이 전용 컨테이너에 연결된다. Cloudflare Quick Tunnel을 다시 시작하면 주소가 바뀔 수 있다. 글과 그림은 로그인 없이 체험할 수 있다. 실시간 음성은 Google 로그인 후 보호자가 직접 테스트한다.

## 처음 사용하기

1. 태블릿을 가로로 놓고 **같이 놀자!**를 누른다. 첫 화면에는 친구와 시작 버튼, 설정만 보인다.
2. 글로 쓰거나 힌트 예시를 누른다. 대화 화면의 마이크 버튼이나 설정에서 **Google 로그인**을 선택한다. 로그인 후 보호자 안내를 확인하고 마이크를 켠다. 평가 중에는 보호자가 직접 테스트한다.
3. “딸기 먹고 싶어”라고 말하면 목표 언어 표현이 나온다. 따라 말하거나 “계속”이라고 하면 다음 질문으로 넘어간다.
4. “기차를 좋아해”, “바다에 가자”, “모래성을 짓자”처럼 관심사를 이어가고 “루루랑 일본어로 이야기하자”라고 해 본다. 친구는 설정에서도 바꿀 수 있다. 언어 메뉴는 없다.
5. **그만**은 현재 대화를 종료한다. 마이크를 한 번 더 누르거나 설정을 열거나 글 입력에 초점을 옮기거나 탭을 떠나면 음성 캡처가 멈춘다.

## 대화형 학습지

다섯 친구 모두 어린이 언어 선생님 역할을 맡는다. 첫 화면에서 따로 모드를 고르지 않는다.

1. “기차 타고 싶어”라고 하면 대화를 이어가면서 **기차 그림 찾아볼까?**라고 제안한다. 제안을 누르거나 “기차 그림 퀴즈 내 줘”라고 말한다. “단어 맞히기 하자”로 그림을 보고 낱말을 찾을 수도 있다.
2. 그림이나 낱말을 누르거나 단어와 번호 중 하나로 답한다. 첫 오답에는 단서를 주고 두 가지 보기를 시도해도 어려우면 함께 읽는다. 끝나면 짧은 생활 표현을 보여 주고 대화를 이어간다. **다음에 할래** 또는 “그냥 얘기하자”로 건너뛴다.
3. 그림 카드 28개는 한국어, 영어, 일본어, 중국어를 지원한다. 힌트는 한국어로 제공한다. 현재 대화에서 맞힌 낱말은 다시 만났을 때 그림을 보고 말해 보도록 제안한다. 퀴즈 정오답과 진행 단계는 브라우저 메모리에만 남고 대화를 끝내면 지워진다.

음성 퀴즈에서도 일반 대화와 같은 입력 검사를 거친다. 브라우저가 음성 인식 결과 또는 터치로 선택한 보기를 판정하고 문제와 피드백만 같은 음성으로 읽도록 요청한다. 글 대화는 다음 요청에 필요한 경우 카드 식별자를 함께 보내고 서버가 해당 카드의 후속 질문을 복원한다.

## 주변 소리가 있는 곳에서

- 기본은 손을 쓰지 않는 대화다. 브라우저에 반향 제거와 잡음 억제를 요청하고 자동 게인 조절을 끈다. Web Audio가 동작하면 105Hz 고역 통과 필터와 약 65ms의 지연을 활용해 작은 소리를 줄인다. 최근 음량, 주변 소리와의 차이, 도란이 음성과의 겹침을 확인한다. Web Audio를 시작할 수 없는 기기는 브라우저의 기본 마이크 경로와 서버의 음성 감지를 사용한다.
- 서버는 원거리 마이크용 잡음 억제와 발화 감지 임계값 0.72를 적용한다. 입력 전사는 `gpt-4o-transcribe`를 사용한다. 평균 토큰 로그 확률이 낮은 입력, 지원하지 않는 문자, 반향으로 추정되는 발화는 화면에 내보내지 않고 실시간 대화 문맥에서 제거한다. 잡음도 판별 전에 외부 API로 전송될 수 있다. 대화 문맥에서 지우는 동작과 외부 서비스의 데이터 보관 정책은 별개다.
- 근처 기기의 말소리와 사용자를 완전히 구별할 수는 없다. **설정 → 시끄러운 곳에서 눌러 말하기**를 켜고 음성 대화를 시작하면 버튼을 누르는 동안만 마이크 트랙을 활성화한다. 기기별 설정은 브라우저에 저장된다. 손을 뗀 후에도 음성 대화 연결은 유지되며 **마이크 끄기**로 종료한다.

## 구성과 데이터

- 웹 화면은 `public/live.js`와 `public/live.css`가 렌더링한다. `../sites/talkbot-mini/dist`의 기본 마크업, 그림, 폰트, 녹음 31개와 명령어 해석기를 공유한다. 오프라인 앱의 `app.js`는 HTTP로 제공하지 않는다.
- `server.mjs`는 화면과 동일 출처의 POST API를 제공한다. `auth.mjs`는 Google 또는 Firebase 토큰의 서명, 발급처, 대상, 수명과 로그인 제공자를 검사한다. 서버 세션 쿠키는 외부 HTTPS에서 HttpOnly, Secure, SameSite=Lax로 발급한다.
- `lesson.mjs`와 `topics.mjs`는 소풍, 기차, 공원, 동물 등 생활 표현과 목표 언어로 다시 말하기를 처리한다. 글로 입력한 다른 질문은 llama.cpp의 Qwen3.5 4B 모델이 최근 여섯 메시지와 함께 처리한다. AI 답과 번역은 오역이나 부정확한 표현이 있을 수 있다. 자동 필터는 아동 안전성 검증을 대신하지 않는다.
- `public/mic.js`에서 보호자 동의 후 WebRTC를 시작한다. `realtime.mjs`는 Google 로그인 세션을 확인하고 브라우저의 SDP 제안을 OpenAI `/v1/realtime/calls`로 교환한다. 브라우저에는 SDP 응답과 도란이의 호출 식별자만 전달한다. 음성은 브라우저와 OpenAI 사이에서 직접 오간다. 인식이 끝나면 입력을 검사한 뒤에 자막을 표시하고 답변을 요청한다. 이 과정에서 음성 인식 대기 시간이 추가된다.
- 실시간 모델은 `gpt-realtime-2.1-mini`이고 추론 강도는 minimal이다. 발화 종료 감지는 520ms의 무음을 사용한다. 자동 응답과 자동 끼어들기는 끄고 검사를 통과한 발화에만 응답한다. 음성 대화는 GPU, Whisper와 Qwen을 거치지 않는다. 언어를 바꿀 때는 연결을 유지하고 친구를 바꿀 때는 음색을 바꾸기 위해 새로 연결한다. 글을 쓰면 마이크가 꺼지고 글 대화로 돌아간다.
- 연결당 10분까지, 90초간 대화가 없으면 클라이언트가 연결을 닫는다. 서버 프로세스당 동시 3건 이하, 시간당 최대 30회 개설 제한을 적용한다. 인증된 모든 Google 계정에 열려 있다. 이 제한은 금액 상한이나 보호자 신원 확인을 보장하지 않는다.
- 음성과 문맥은 OpenAI로 전송된다. 앱은 음성 파일과 대화 원문을 DB나 로그에 기록하지 않는다. 앱 서버의 일시적인 문맥은 종료하거나 15분간 미사용 시 만료된다. OpenAI의 데이터 보관 설정은 별도다. [미성년자 대상 API 안내](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)에 따라 아동 개인정보를 보내기 전에 프로젝트의 Zero Data Retention 적용을 확인해야 한다. 현재는 보호자 체험용이다.
- 체험 세션은 2시간이고 서버 재시작 시 초기화된다. 로그인 세션은 7일이다. SQLite에는 해시 처리한 계정 식별자와 세션, 만료 시각, 친구와 언어, 답변 횟수만 저장한다. 학습 기록 삭제 시 모든 기기의 도란이 로그인 세션을 종료한다. Google 또는 Firebase 계정 자체를 삭제하지 않는다.

## 로그인 연결

Firebase 전용 프로젝트 `dorani-talkbot-7fa3`의 Google 제공자가 활성화됐다. 서버 전용 `~/works/dorani/auth.env`(0600)에 `OPENAI_API_KEY`를 둔다. 저장소, 클라이언트 코드, 빌드 컨텍스트에 비밀 키를 넣지 않는다. Google 팝업은 일반 Safari 또는 Chrome에서 테스트한다.

- Firebase를 쓰면 Google 제공자를 활성화하고 실제 호스트를 승인된 도메인에 추가한다. `~/works/dorani/auth.env`에 웹앱의 `FIREBASE_PROJECT`, `FIREBASE_APP_ID`, `FIREBASE_API_KEY`를 지정한다. 브라우저에 제공되는 공개 웹 설정이다. 관리자 비밀 키는 필요 없다.
- Google Identity Services를 직접 쓰면 Google Cloud 웹 클라이언트에서 실제 HTTPS 출처를 승인하고 같은 파일에 `GOOGLE_CLIENT_ID`를 지정한다. 두 방식 중 하나만 사용한다.
- 호스트가 바뀌면 제공자에도 새 호스트를 등록하고 이전 임시 호스트는 제거한다. 장기 운영 전 고정 도메인을 연결한다. 설정 변경 후 `docker compose -p dorani up -d --no-deps app`을 실행한다. 앱의 **설정 → Google 로그인**에서 로그인과 로그아웃, 재로그인 후 학습 횟수 복원을 확인한다.

## 실행과 운영

프로젝트 루트에서 `cd web && npm ci && npm test`를 실행하면 인터넷과 실제 Google 계정 없이 테스트할 수 있다. Node 22.15 이상이 필요하다. `npm start`의 기본 주소는 http://127.0.0.1:3400 이다. 로컬에서 `MODEL_URL` 및 인증·OpenAI 설정을 지정하지 않으면 미리 준비한 대화와 글 입력으로 동작한다.

서버 경로는 `~/works/dorani`다. 공개 접점은 터널과 연결되는 app 한 개다. 호스트의 13500 포트는 루프백에서만 열린다. 텍스트용 tutor는 도란이 내부 Docker 네트워크에만 연결된다. GPU와 기존 서비스는 사용하지 않는다.

- 신규 설치는 프로젝트 루트에서 `sh web/ops/bootstrap.sh`로 진행한다. 이미 설치된 서버에서는 초기화하지 않는다.
- 앱 배포는 `sh web/ops/deploy.sh`로 진행한다. 허용된 파일만 전송하고 새 태그로 이미지 빌드 후 웹 컨테이너를 교체한다. DB와 터널을 유지한다. 도메인 변경 후 이 명령으로 새 출처를 반영할 수 있다.
- 서버 작업 폴더에서 `docker compose -p dorani ps`로 상태를 확인한다. `cat public-origin`은 마지막으로 배포 시 확인한 주소다. `docker compose -p dorani-edge -f web/ops/edge.yml logs`에서 현재 터널 주소를 확인한다.
- 장애 시 서버의 `.env`에서 `RELEASE`를 이전 태그로 되돌리고 `docker compose -p dorani up -d --no-deps app`을 실행한다. DB 마이그레이션은 별도로 검토한다.

[Firebase Google 로그인](https://firebase.google.com/docs/auth/web/google-signin) · [ID 토큰 검증](https://firebase.google.com/docs/auth/admin/verify-id-tokens) · [Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) · [대화 모델](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF) · [Realtime 연결](https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/create/) · [Realtime 음성 모델](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini)
