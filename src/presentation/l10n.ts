// 화면 문구를 언어별로 고르는 길. 화면마다 `copy.ts`에 기본 언어(ko) 표를 두고, 다른 언어 표는 같은 꼴로 일부만 채워요.
// 읽는 순간의 언어(`currentLocale`)로 찾고, 그 언어에 없는 문구는 기본 언어로 보여요. 그래서 부르는 쪽(`COPY.endTurn`)은 그대로예요.
import { currentLocale } from "../core/data";
import { DEFAULT_LOCALE, type Locale } from "../core/l10n";

/** 영어 용어 이름 (`data/locales/en/terms.json`). 이름은 Lucy가 정해요: 정하기 전에는 `[burn]`처럼 보여요 */
export { enTerm as term } from "../core/l10n";

/** 다른 언어 표: 기본 언어 표와 같은 꼴, 모든 칸이 선택이에요. 배열은 통째로 바꿔요 */
export type CopyTable<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: CopyTable<T[K]> }
      : string;

type Tables<T> = Partial<Record<Exclude<Locale, typeof DEFAULT_LOCALE>, CopyTable<T>>>;

/** 모든 문구 표 (검사용) */
export const COPY_TABLES: { name: string; ko: object; others: Record<string, object | undefined> }[] = [];

const isBranch = (v: unknown): v is object => typeof v === "object" && v !== null && !Array.isArray(v);

function view<T extends object>(base: T, pick: () => object | undefined): T {
  const kids = new Map<PropertyKey, object>();
  return new Proxy(base, {
    get(target, key, receiver) {
      const fallback = Reflect.get(target, key, receiver);
      if (isBranch(fallback)) {
        let kid = kids.get(key);
        if (!kid) {
          kid = view(fallback, () => {
            const t = pick() as Record<PropertyKey, unknown> | undefined;
            const v = t?.[key];
            return isBranch(v) ? v : undefined;
          });
          kids.set(key, kid);
        }
        return kid;
      }
      const own = pick() as Record<PropertyKey, unknown> | undefined;
      return own && own[key] !== undefined ? own[key] : fallback;
    },
  });
}

/**
 * 언어별 문구 표. 기본 언어 표의 getter는 그대로 살아서, 다른 화면의 문구를 빌려 쓰는 칸(`get leave() { return RUN_COPY.leave; }`)도 언어를 따라가요.
 * 예: `export const COPY = localized("battle", { endTurn: "턴 종료" }, { en: { endTurn: "End Turn" } })`
 */
export function localized<T extends object>(name: string, ko: T, others: Tables<T>): T {
  COPY_TABLES.push({ name, ko, others: others as Record<string, object | undefined> });
  return view(ko, () => (currentLocale() === DEFAULT_LOCALE ? undefined : (others as Record<string, object | undefined>)[currentLocale()]));
}

/** 다른 언어 표에서 빠진 칸 (검사용). 기본 언어 표에 있고 그 언어 표에 없는 잎의 경로를 돌려줘요. 빌려 쓰는 칸(getter)은 빼요 */
export function missingKeys(ko: object, other: object | undefined, prefix = ""): string[] {
  const out: string[] = [];
  for (const key of Object.keys(ko)) {
    const path = prefix ? `${prefix}.${key}` : key;
    // 다른 표의 문구를 빌려 쓰는 칸(getter)은 빌려 온 표가 언어를 맡아요
    if (Object.getOwnPropertyDescriptor(ko, key)?.get) continue;
    const k = Reflect.get(ko, key);
    const o = other ? Reflect.get(other, key) : undefined;
    if (isBranch(k)) out.push(...missingKeys(k, isBranch(o) ? o : undefined, path));
    else if (o === undefined) out.push(path);
  }
  return out;
}
