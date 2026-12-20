export const topics = [
	{ name: "주간보고", icon: "ClipboardList", color: "#487e92", match: /週報|周报|週次報告|주간\s*보고|월간\s*보고|weekly report/i },
	{ name: "음성", icon: "AudioLines", color: "#387f94", match: /音声|语音|文字起こし|听写|음성|받아쓰기|오디오|녹취|\b(tts|asr|speech|audio|dictation)\b/i },
	{ name: "문서 검증", icon: "FileSearch", color: "#7062ae", match: /文書検証|改ざん|文档验证|篡改检测|위변조|위조\s*탐지|포렌식|forensic/i },
	{ name: "업무 기록", icon: "FileText", color: "#537eaa", match: /業務日誌|議事録|工作日志|会议纪要|업무\s*(기록|일지|노트)|회의록|작업\s*일지|work log/i },
	{ name: "추천서", icon: "FilePenLine", color: "#9d6750", match: /推薦状|推荐信|추천서|지원서|자기소개서|letter of recommendation/i },
	{ name: "생일", icon: "Cake", color: "#b45c7e", match: /誕生日|生日|생일|birthday/i },
	{ name: "자동차", icon: "Car", color: "#437f72", match: /自動車|汽车|自動車保険|자동차|차량|운전자|자동차보험|car insurance/i },
	{ name: "연구", icon: "Microscope", color: "#7966ae", match: /研究|論文|论文|実験|实验|연구|논문|실험|\bresearch\b|\bpaper\b/i },
	{ name: "프로젝트", icon: "FolderKanban", color: "#956c40", match: /社内|内部项目|사내|내부\s*(업무|프로젝트)|\b(internal|intranet)\b/i },
	{ name: "발표", icon: "Presentation", color: "#ad6941", match: /発表|スライド|演示文稿|presentation|발표|슬라이드|프레젠테이션/ },
	{ name: "결혼식", icon: "Heart", color: "#ad5c76", match: /結婚式|婚礼|웨딩|결혼식|청첩장|wedding/i },
	{ name: "앱 모음", icon: "LayoutGrid", color: "#467e8a", match: /アプリ一覧|应用列表|app drawer|앱\s*서랍|메인\s*도어/ },
	{ name: "자료 조사", icon: "Files", color: "#637b95", match: /資料調査|资料收集|source research|자료\s*(조사|찾기|수집)/ },
	{ name: "확장 프로그램", icon: "Puzzle", color: "#506fa3", match: /拡張機能|プラグイン|扩展程序|插件|확장\s*프로그램|플러그인|browser extension/i },
];

export function topicFor(title: string) {
	return topics.find((topic) => topic.match.test(title));
}
