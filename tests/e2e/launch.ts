// e2e가 같이 쓰는 Electron 실행. 패키지된 앱을 보려면 DEMOGAME_EXE에 실행 파일 경로를 줘요 (`pnpm dist` 뒤, 예: release/mac-arm64/demogame.app/Contents/MacOS/demogame).
import { _electron as electron, type ElectronApplication } from "@playwright/test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** 저장 폴더(dir, 없으면 새 임시 폴더)로 앱을 띄워요 */
export async function launch(dir?: string): Promise<{ app: ElectronApplication; userData: string }> {
  const userData = dir ?? await mkdtemp(join(tmpdir(), "demogame-e2e-"));
  // GPU 없는 CI에서도 WebGL이 돌게 소프트웨어 렌더러를 써요. 루트(컨테이너)에서는 샌드박스를 끌 수밖에 없어요.
  // 맥에서는 이 플래그가 WebGL을 깨뜨려서(ANGLE 초기화 실패) 리눅스에서만 써요.
  // GPU 없는 윈도 CI도 같은 길을 써요 (DEMOGAME_SOFTWARE_GL=1)
  const args = process.platform === "linux" || process.env.DEMOGAME_SOFTWARE_GL ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [];
  if (process.getuid?.() === 0) args.unshift("--no-sandbox");
  const exe = process.env.DEMOGAME_EXE;
  const app = await electron.launch({ ...(exe ? { executablePath: exe, args } : { args: [...args, "."] }), env: { ...process.env, DEMOGAME_USER_DATA: userData } });
  return { app, userData };
}
