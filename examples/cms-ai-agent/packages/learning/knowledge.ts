import {embed, localIndex, parseGuide, type GuideIndex} from './vectors.ts';

export const maxQuestionLength = 250;

// Synthetic data from static/samples/editor-guide.md. Matching a topic and
// having enough evidence to answer a specific question are separate checks.
export const sections = [
  {
    label:'建立頁面',
    supports:/^(?:(?:如何|怎樣|怎麼|怎樣才能|可以如何)(?:建立|新增)(?:一個|一份)?(?:新|aboutus)?(?:頁面|草稿)|建頁步驟|如何建頁|how(?:to|doi|cani)create(?:anew|a)?(?:cms)?page)$/,
    text:'進入「頁面」，選擇「新增草稿」，填入標題、語言及內文，再按「儲存草稿」。畫面會提供頁面 ID。',
  },
  {
    label:'新增語言版本',
    supports:/^(?:(?:如何|怎樣|怎麼)(?:為頁面)?(?:新增|建立|設定)(?:一個)?(?:英文版|多語言(?:頁面)?|語言版本|翻譯版本)|新增英文版之前要先做甚麼|加英文頁前要先做甚麼|how(?:to|doi|cani)(?:configure|create|setup)amultilingualpage)$/,
    text:'先確認站點已啟用目標語言。在原頁選擇「新增語言版本」，指定目標語言並儲存草稿。未看到目標語言時，請站點管理員檢查設定。',
  },
  {
    label:'Media Library',
    supports:/^(?:(?:如何|怎樣|怎麼)管理medialibrary|(?:medialibrary)?(?:(?:可以|可)上傳(?:哪些|甚麼|什麼)(?:格式的?)?圖片|(?:如何|怎樣|怎麼)(?:在medialibrary)?(?:上傳|加)圖片|(?:支援|接受)哪些(?:圖片)?格式|圖片格式)|how(?:to|doi|cani)manage(?:mediaassets|(?:the)?medialibrary))$/,
    text:'在 Media Library 搜尋檔名可找到已上傳的媒體。要加入圖片，選擇「新增媒體」，選取 PNG 或 JPEG 圖片。先填寫替代文字，再確認上傳。',
  },
  {
    label:'角色與閱讀權',
    supports:/^(?:(?:如何|怎樣|怎麼)(?:設定|管理)(?:用戶|使用者)權限|how(?:to|doi|cani)(?:configure|manage)userpermissions)$/,
    text:'在「站點設定」開啟「成員與角色」，核對目標站點及成員，再由有權管理角色的人員指派所需角色。編輯者如沒有管理權，請向站點管理員提出申請。',
  },
];

// Bundled for the static site. The Node server indexes the actual Markdown file.
const compiled = localIndex(parseGuide('# 編輯指南 v3\n\n虛構手冊\n\n' +
  sections.map(s => '## ' + s.label + '\n\n' + s.text).join('\n\n')));

export function supported(query: string, label: string) {
  const normal = query.normalize('NFKC').toLowerCase().replace(/\s/g, '')
    .replace(/^請問/, '').replace(/^使用手冊/, '').replace(/^請?教我/, '如何')
    .replace(/^點樣|^點(?=建立|新增|設定)/, '如何').replace(/[?。!]+$/, '');
  return !!sections.find(s => s.label === label)?.supports.test(normal);
}
export function approvedChunks(markdown: string) {
  const chunks = parseGuide(markdown);
  if (chunks.length !== sections.length ||
      chunks.some(c => !sections.some(s => c.label === s.label && c.text === s.text))) {
    throw Error('教學手冊與已核准版本不符');
  }
  return chunks;
}
export function retrieveLesson(question: string, canRead: boolean, index: GuideIndex = compiled) {
  const allowed = canRead ? sections : [];
  const hits = index.search(embed(question), canRead);
  const top = hits[0];
  const insufficient = !top || !supported(question, top.label);
  return {allowed, hits, insufficient};
}
