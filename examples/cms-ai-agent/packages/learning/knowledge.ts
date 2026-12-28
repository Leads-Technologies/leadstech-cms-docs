// Synthetic data from static/samples/editor-guide.md. Matching a topic and
// having enough evidence to answer a specific question are separate checks.
export const sections = [
  {
    label:'建立頁面',terms:['新增頁面','建頁','新增草稿','建立頁面','新頁面','建立一個頁面','新增一個頁面','建立草稿','新增一份草稿','建立產品頁','建立aboutus頁面','新增aboutus頁面','建立一個aboutus頁面','新增一個aboutus頁面','新增產品頁'],
    supports:/^(?:(?:如何|怎樣|怎麼|怎樣才能|可以如何)(?:建立|新增)(?:一個|一份)?(?:新|aboutus)?(?:頁面|草稿)|建頁步驟|如何建頁)$/,
    text:'進入「頁面」，選擇「新增草稿」，填入標題、語言及內文，再按「儲存草稿」。畫面會提供頁面 ID。',
  },
  {
    label:'新增語言版本',terms:['多語言','語言版本','英文版','英文頁','翻譯版本'],
    supports:/^(?:(?:如何|怎樣|怎麼)(?:為頁面)?(?:新增|建立|設定)(?:一個)?(?:英文版|多語言(?:頁面)?|語言版本|翻譯版本)|新增英文版之前要先做甚麼|加英文頁前要先做甚麼)$/,
    text:'先確認站點已啟用目標語言。在原頁選擇「新增語言版本」，指定目標語言並儲存草稿。未看到目標語言時，請站點管理員檢查設定。',
  },
  {
    label:'Media Library',terms:['圖片','上傳','媒體','medialibrary'],
    supports:/^(?:(?:如何|怎樣|怎麼)管理medialibrary|(?:medialibrary)?(?:(?:可以|可)上傳(?:哪些|甚麼|什麼)(?:格式的?)?圖片|(?:如何|怎樣|怎麼)(?:在medialibrary)?(?:上傳|加)圖片|(?:支援|接受)哪些(?:圖片)?格式|圖片格式))$/,
    text:'在 Media Library 搜尋檔名可找到已上傳的媒體。要加入圖片，選擇「新增媒體」，選取 PNG 或 JPEG 圖片。先填寫替代文字，再確認上傳。',
  },
  {
    label:'角色與閱讀權',terms:['用戶權限','使用者權限','角色','閱讀權'],
    supports:/^(?:如何|怎樣|怎麼)(?:設定|管理)(?:用戶|使用者)權限$/,
    text:'在「站點設定」開啟「成員與角色」，核對目標站點及成員，再由有權管理角色的人員指派所需角色。編輯者如沒有管理權，請向站點管理員提出申請。',
  },
];

export function retrieveLesson(submitted:string, canRead:boolean) {
  const question = submitted.normalize('NFKC').toLowerCase().replace(/\s/g,'').replace(/^請問/,'').replace(/^使用手冊/,'')
    .replace(/^請?教我/,'如何').replace(/^點樣|^點(?=建立|新增|設定)/,'如何').replace(/[?。!]+$/,'');
  const allowed = canRead ? sections : [];
  const hits = allowed.filter(item=>item.terms.some(term=>question.includes(term)));
  const insufficient = hits.length!==1 || !hits[0].supports.test(question);
  return {allowed,hits,insufficient};
}
