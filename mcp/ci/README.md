# 워크플로 원본

워크플로 파일은 여기에 두고, `.github/workflows/`에는 **같은 내용**을 올립니다.

- `deploy-prebuilt.yml` → `.github/workflows/deploy-prebuilt.yml`
- `mcp-verify.yml` → `.github/workflows/mcp-verify.yml`

이렇게 나눠 두는 이유: Pickle GitHub 연결에는 워크플로 파일 쓰기(`workflows` 권한)가 없어
`git push`가 `.github/workflows/` 경로를 거부합니다. GitHub 웹 업로드 화면으로 올리면 같은 파일이
그대로 커밋되므로, 원본을 저장소 안에 남겨 두고 언제든 바이트를 맞출 수 있게 합니다.

```bash
# 두 파일이 같은지 확인
diff mcp/ci/deploy-prebuilt.yml .github/workflows/deploy-prebuilt.yml
diff mcp/ci/mcp-verify.yml    .github/workflows/mcp-verify.yml
```
