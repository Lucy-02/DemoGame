// 언어별 문구 표. 표마다 id → 문구 필드예요. 새 언어는 폴더를 만들고 여기에 더해요.
// terms: 다른 언어의 용어 이름(용어 사전 id · element.* · stage.*). 이름은 Lucy가 정해요: 정하기 전에는 "TODO_NAME"이고 화면에는 `[id]`로 보여요.
import koCards from "./ko/cards.json";
import enCards from "./en/cards.json";
import koEquipment from "./ko/equipment.json";
import enEquipment from "./en/equipment.json";
import enTerms from "./en/terms.json";

export const LOCALES = {
  ko: { cards: koCards, equipment: koEquipment },
  en: { cards: enCards, equipment: enEquipment as Record<string, { name: string }>, terms: enTerms as Record<string, string> },
};
