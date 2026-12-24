# 훈련장 (Three.js 3D FPS)

Three.js로 만드는 3D FPS의 첫 단계입니다. 지금은 모바일 조작 UI와 훈련장 맵이 있습니다.

## 실행

```bash
python3 -m http.server 3000
```

브라우저에서 `http://localhost:3000`을 엽니다.

- 휴대폰: 가로로 들고 왼쪽을 밀어 이동, 오른쪽을 끌어 둘러보기, 오른쪽 버튼으로 발사·점프·재장전
- 컴퓨터: 화면을 클릭해 시작한 뒤 WASD, 마우스, 클릭, Space, R 사용
- `?touch=1`을 붙이면 컴퓨터에서도 터치 UI를 볼 수 있습니다.

## 파일

- `index.html`: 화면 구조 (HUD, 터치 UI, 시작 창)
- `css/style.css`: 화면 스타일
- `js/main.js`: 렌더러, 조명, 게임 루프, 일시정지
- `js/map.js`: 훈련장 맵, 충돌 상자, 표적
- `js/player.js`: 이동, 점프, 충돌, 시점
- `js/controls.js`: 터치 조이스틱, 버튼, 키보드/마우스
- `js/weapon.js`: 발사, 재장전, 표적 맞히기
- `js/hud.js`: HUD 갱신
- `vendor/`: Three.js 0.188.0 (MIT 라이선스)
