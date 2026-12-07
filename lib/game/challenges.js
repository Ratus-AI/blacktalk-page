// 由 scripts/extract-content.mjs 从原站存档生成，请勿手改。
// 题库 3 档 × 50 题，字段：id / title / message / breakdown / terms / skills / isTrap / choices[]
// 三档上司设定，trapCount 决定本档抽几道陷阱题。
export const CHALLENGES = [
  {
    "id": "friendly",
    "title": "友善型上司",
    "boss": "林组长",
    "difficulty": "简单",
    "description": "多数指令直给，偶尔要自己排一下先后。",
    "trapCount": 2
  },
  {
    "id": "normal",
    "title": "正常型上司",
    "boss": "周总",
    "difficulty": "正常",
    "description": "一半的任务里，有几件合理的事等你取舍。",
    "trapCount": 5
  },
  {
    "id": "hard",
    "title": "刁钻型上司",
    "boss": "陈总",
    "difficulty": "困难",
    "description": "经常一句话塞进好几件事，交付顺序由你判断。",
    "trapCount": 8
  }
];
