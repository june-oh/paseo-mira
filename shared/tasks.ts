// Stable metadata keys and short display names in ko, en, ja, zh-CN.
// Match concrete outcomes before generic platforms.
type Task = [string, string, string, string, string, string, RegExp];
export const tasks: Task[] = [
	["배포", "Release", "リリース", "发布", "Rocket", "#448374", /배포|릴리스|リリース|发布版本|\b(?:deploy(?:ment)?|release)\b/i],
	["모니터링", "Monitoring", "監視", "监控", "Activity", "#40878e", /모니터링|모니터\s*대시보드|監視|监控|\bmonitoring\b/i],
	["디버깅", "Debugging", "デバッグ", "调试", "Bug", "#b46150", /버그|디버그|오류\s*수정|デバッグ|调试|\b(?:debugging|debug|bugfix|fix a bug)\b/i],
	["번역", "Translation", "翻訳", "翻译", "Languages", "#678d54", /번역|翻訳|翻译|\btranslat(?:ion|e|ing)\b/i],
	["코드 리뷰", "Code review", "コードレビュー", "代码审查", "GitPullRequest", "#53867d", /코드\s*리뷰|code review|コードレビュー|代码审查/i],
	["리팩터링", "Refactoring", "リファクタリング", "重构", "GitBranch", "#608f79", /리팩[터토]링|refactor|リファクタリング|重构/i],
	["성능 개선", "Performance", "性能改善", "性能优化", "Gauge", "#a48042", /성능\s*(개선|최적화)|performance tuning|性能改善|性能优化/i],
	["영상 편집", "Video editing", "動画編集", "视频剪辑", "Clapperboard", "#b26349", /영상.*(교체|편집)|video edit|動画編集|视频剪辑/i],
	["보고서", "Report", "レポート", "报告", "ClipboardList", "#5075ab", /주간\s*보고|보고서|レポート|週報|报告|周报|\breports?\b/i],
	["픽셀아트", "Pixel art", "ドット絵", "像素画", "Grid3X3", "#aa658a", /도트\s*(그림|한 장|커버|이미지|아트)|픽셀\s*아트|pixel art|ドット絵|像素画/i],
	["브라우저 확장", "Browser extension", "ブラウザ拡張", "浏览器扩展", "Puzzle", "#547db0", /확장\s*프로그램|엣지\s*확장|(?:browser|edge|chrome) extension|ブラウザ拡張|浏览器扩展/i],
	["MCP", "MCP", "MCP", "MCP", "Cable", "#38897a", /\bMCP\b/i],
	["UI·UX", "UI/UX", "UI・UX", "界面设计", "PanelsTopLeft", "#8764b3", /사용성|화면\s*설계|ユーザビリティ|可用性|\b(?:ui|ux|usability)\b/i],
	["논문", "Paper", "論文", "论文", "BookOpen", "#8371bd", /논문|論文|论文|\b(arxiv|paper)\b/i],
	["테스트", "Testing", "テスト", "测试", "TestTube", "#598c75", /테스트|テスト|测试|\b(tests?|testing|qa)\b/i],
	["스킬", "Skill", "スキル", "技能", "Wrench", "#718270", /스킬|スキル|技能|\bskills?\b/i],
	["브리핑", "Briefing", "ブリーフィング", "简报", "Newspaper", "#649055", /아침\s*(브리핑|요약)|daily digest|briefing|朝の要約|ブリーフィング|简报/i],
	["업무 기록", "Work log", "業務日誌", "工作日志", "FileText", "#4e7994", /업무\s*(기록|항목|일지)|work log|業務日誌|工作日志/i],
	["지도", "Map", "地図", "地图", "Map", "#508c93", /지도\s*(시안|제작)|map design|地図|地图/i],
	["추천서", "Reference letter", "推薦状", "推荐信", "FilePenLine", "#996b54", /추천서|推薦状|推荐信|recommendation letter|letter of recommendation|reference letter/i],
	["플러그인", "Plugin", "プラグイン", "插件", "Puzzle", "#506fa3", /확장\s*프로그램|플러그인|엣지\s*확장|プラグイン|插件|插件开发|拡張機能|扩展程序|\b(?:plugins?|browser extension)\b/i],
	["일러스트", "Illustration", "イラスト", "插画", "Brush", "#ad6481", /도트\s*(?:그림|이미지|커버|한 장)|리드로잉|그림\s*(?:다시|재|그|제작)|이미지\s*(?:다시|생성)|イラスト|插画|pixel art|illustration|redraw|그리기|이미지\s*다시/i],
	["음성인식", "ASR", "音声認識", "语音识别", "AudioLines", "#388995", /받아쓰기|음성\s*인식|音声認識|文字起こし|语音识别|听写|\b(asr|dictation|speech recognition|transcribe)\b/i],
	["음성합성", "TTS", "音声合成", "语音合成", "AudioLines", "#337b9b", /음성\s*합성|音声合成|语音合成|\btts\b|text.to.speech/i],
	["애니메이션", "Animation", "アニメーション", "动画", "Film", "#b56654", /애니메이션|アニメーション|动画|\b(animation|manim)\b/i],
	["자료 조사", "Source research", "資料調査", "资料检索", "Files", "#647f9a", /자료\s*(조사|찾기|수집)|source research|資料調査|资料检索/i],
	["위변조 탐지", "Forensics", "改ざん検知", "篡改检测", "FileSearch", "#7560a3", /위변조|포렌식|forensics?|改ざん検知|篡改检测/i],
	["모델 평가", "Model evaluation", "モデル評価", "模型评估", "ChartColumn", "#8474b8", /모델\s*(비교|평가)|model evaluation|モデル評価|模型评估/i],
	["학습", "Training", "学習", "训练", "Brain", "#8271a2", /모델\s*학습|미세\s*조정|fine.tun(?:e|ing)|model training|モデル学習|模型训练/i],
	["SNS", "Social media", "SNS", "社交媒体", "Share2", "#688e52", /SNS\s*(글|게시)|X\s*게시|social media|SNS投稿|社交媒体/i],
	["비교 사이트", "Comparison site", "比較サイト", "比价网站", "Globe", "#4374a3", /비교\s*사이트|comparison site|比較サイト|比价网站/i],
	["랜딩 페이지", "Landing page", "ランディングページ", "落地页", "PanelsTopLeft", "#4e7aa1", /랜딩\s*페이지|landing page|ランディングページ|落地页/i],
	["프론트엔드", "Frontend", "フロントエンド", "前端", "LayoutGrid", "#437e98", /프론트엔드|front[ -]end|frontend|フロントエンド|前端/i],
	["백엔드", "Backend", "バックエンド", "后端", "Server", "#5278ab", /백엔드|back[ -]end|backend|バックエンド|后端/i],
	["API", "API", "API", "API", "Cable", "#448786", /\bAPI\b/i],
	["데이터베이스", "Database", "データベース", "数据库", "Database", "#627db5", /데이터베이스|データベース|数据库|\b(database|sql|postgresql)\b/i],
	["로고", "Logo", "ロゴ", "标志", "Palette", "#a45b81", /로고|ロゴ|标志设计|\blogo\b/i],
	["일정", "Itinerary", "旅程", "行程", "Calendar", "#438497", /여행\s*일정|새해\s*코스|itinerary|旅程|行程/i],
	["장소 검색", "Places", "場所検索", "地点搜索", "MapPin", "#41887e", /장소\s*(추천|검색|우선)|맛집\s*리스트|place search|場所検索|地点搜索/i],
	["연동", "Integration", "連携", "集成", "Cable", "#39827f", /연동|MCP\s*(?:설치|연결|조사)|連携|集成|\bintegration\b/i],
	["자동화", "Automation", "自動化", "自动化", "Workflow", "#398067", /자동화|아침\s*(?:브리핑|요약)|自動化|自动化|\bautomation\b/i],
	["음성", "Voice", "音声", "语音", "AudioLines", "#387f94", /음성|音声|语音|\bspeech\b/i],
	["웹", "Web", "ウェブ", "网站", "Globe", "#477eac", /웹사이트|웹\s*앱|비교\s*사이트|랜딩\s*페이지|ウェブ|网站|\b(?:website|web app|landing page)\b|앱\s*서랍/i],
	["앱", "App", "アプリ", "应用", "LayoutGrid", "#586fb0", /앱\s*(?:개발|만들|구현|제작|설계)|アプリ開発|应用开发|\b(?:desktop|mobile|build an) app\b|앱$/i],
	["문서", "Documents", "文書", "文档", "FileText", "#537eaa", /문서\s*(?:정리|작성|재구성)|보고서|주간\s*보고|업무\s*기록|文書作成|编写文档|\bdocumentation\b/i],
	["연구", "Research", "研究", "研究", "FlaskConical", "#7a64b0", /논문|실험|연구|研究|論文|论文|arxiv|research|paper|experiment/i],
	["메일", "Email", "メール", "邮件", "Mail", "#b0565a", /메일|邮件|メール|email|e-mail/i],
	["발표", "Slides", "発表", "演示", "Presentation", "#8a6a3f", /발표|슬라이드|演示|スライド|slides?|presentation/i],
	["여행", "Travel", "旅行", "旅行", "Plane", "#3f86a8", /여행|항공|숙소|旅行|旅游|travel|flight|hotel/i],
	["쇼핑", "Shopping", "買い物", "购物", "ShoppingBag", "#b06a45", /쇼핑|구매|购物|買い物|shopping|purchase/i],
	["디자인", "Design", "デザイン", "设计", "Palette", "#b0607e", /디자인|로고|브랜딩|设计|デザイン|design|logo|branding/i],
	["영상", "Video", "動画", "视频", "Clapperboard", "#a0584a", /영상|동영상|動画|视频|video/i],
	["설정", "Setup", "設定", "设置", "Settings", "#6f6c66", /설정|설치|設定|设置|setup|install/i],
	["에이전트", "Agents", "エージェント", "智能体", "Bot", "#3f8a86", /에이전트|智能体|エージェント|\bagents?\b/i],
	["글쓰기", "Writing", "執筆", "写作", "PenLine", "#5a8a4f", /글쓰기|초안|원고|번역|執筆|写作|draft|writing|translat/i],
	["조사", "Lookup", "調査", "调查", "Search", "#6b7a8f", /조사|검색|調査|调查|lookup|search/i],
	["개발", "Dev", "開発", "开发", "Code", "#4f78ad", /개발|코드|플러그인|버그|구현|기능|디버그|開発|开发|plugin|code|debug|fix|build|python|cuda|\bapi\b/i],
	["업무", "Work", "業務", "工作", "Briefcase", "#a37a3c", /회의|업무|보고|会議|会议|work|meeting|report/i],
];

const abbreviations = new Map([["음성인식", "ASR"], ["음성합성", "TTS"], ["API", "API"], ["MCP", "MCP"], ["UI·UX", "UI/UX"]]);
const byKey = new Map(tasks.map(row => [row[0], row]));
const byLabel = new Map<string, Task>();
for (const row of tasks) for (const label of [row[0], row[1], row[2], row[3]]) byLabel.set(label, row);

function language(locale: string) {
	return locale.startsWith("ko") ? 0 : locale.startsWith("ja") ? 2 : locale.startsWith("zh") ? 3 : 1;
}

// The category a title tag names, in any of the four languages.
export function taskKey(label: string) {
	return byLabel.get(label)?.[0];
}

export function taskLabel(key: string, locale: string) {
	return abbreviations.get(key) ?? byKey.get(key)?.[language(locale)];
}

export function displayTitle(title: string, locale: string) {
	return title.replace(/^\[([^\]]+)\] /u, (original, label) => {
		const row = byLabel.get(label);
		if (row) return "[" + taskLabel(row[0], locale) + "] ";
		for (const short of abbreviations.values()) {
			if (!label.startsWith(short + " ")) continue;
			const action = byLabel.get(label.slice(short.length + 1));
			if (action) return "[" + short + " " + taskLabel(action[0], locale) + "] ";
		}
		return original;
	});
}

const specific = tasks.slice(0, tasks.findIndex(row => row[0] === "연구"));
export function taskCategory(title: string, prompt = "") {
	return specific.find(row => row[6].test(title))?.[0] ?? specific.find(row => row[6].test(prompt.slice(0, 240)))?.[0];
}

const activities: [string, RegExp][] = [
	["배포", /배포|릴리스|deploy|release|リリース|发布/i],
	["디버깅", /버그|디버깅|debug|bugfix|デバッグ|调试/i],
	["모델 평가", /모델 평가|model evaluation|モデル評価|模型评估/i],
	["테스트", /테스트|테스팅|\btest(?:s|ing)?\b|テスト|测试/i],
	["학습", /학습|미세 조정|training|fine.tun|学習|训练/i],
	["연구", /연구|실험|논문|비교|연구용|research|experiment|paper|compar(?:e|ison)|研究|実験|論文|论文|实验|比較|比较/i],
	["개발", /개발|구현|앱|만들|\b(dev|build|develop(?:ment)?|implement(?:ation)?|app)\b|開発|実装|开发|实现/i],
	["연동", /연동|연결|integration|連携|集成|连接/i],
	["설정", /설치|설정|install|setup|設定|安装|设置/i],
];

export function subjectTask(title: string, category: unknown, prompt = title): string[] | undefined {
	const existing = (Array.isArray(category) ? category : [category]).filter((k): k is string => typeof k === "string");
	const detect = (text: string) => {
		if (/받아쓰기|음성\s*인식|音声認識|语音识别|文字起こし|听写|speech recognition|dictation|transcribe|(?:^|[^a-z])asr(?![a-z])/i.test(text)) return "음성인식";
		if (/음성\s*합성|音声合成|语音合成|text.to.speech|(?:^|[^a-z])tts(?![a-z])/i.test(text)) return "음성합성";
		return ["MCP", "API", "UI·UX"].find(key => byKey.get(key)?.[6].test(text));
	};
	const direct = detect(title) ?? detect(prompt.slice(0, 240));
	const action = activities.find(([, re]) => re.test(title))?.[0] ?? activities.find(([, re]) => re.test(prompt.slice(0, 240)))?.[0];
	const ownTask = taskCategory(title);
	const related = !ownTask || ownTask === action || ownTask === "논문" || ownTask === "앱";
	const subject = direct ?? (action && related && !/메일|번역|게시|logo|email|translation|post/i.test(title) ? existing.find(k => abbreviations.has(k)) : undefined);
	if (!subject) return;
	const stage = action ?? (existing.includes(subject) ? existing.find(k => activities.some(([name]) => k === name)) : undefined);
	return stage ? [subject, stage] : [subject];
}

export function titleLabel(title: string, category: unknown, prompt: string) {
	const source = (Array.isArray(category) ? category : [category])
		.find(item => typeof item === "string" && item.trim())?.trim();
	const key = taskCategory(title, prompt) ?? source;
	const label = byKey.get(key) ?? tasks.find(row => row[6].test(prompt));
	const locale = /[가-힣]/.test(prompt) ? "ko" : /[ぁ-ヿ]/.test(prompt) ? "ja" : /\p{Script=Han}/u.test(prompt) ? "zh" : "en";
	const pair = subjectTask(title, category, prompt);
	if (pair) return pair.map(k => taskLabel(k, locale)).join(" ");
	return label ? taskLabel(label[0], locale)! : ["일반","General","一般","常规"][language(locale)];
}

export function matchesTask(key: string, query: string) {
	return !query || !!byKey.get(key)?.slice(0, 4).some(label => String(label).toLowerCase().includes(query.toLowerCase()));
}

// Sidebar-only names. A later rename always invalidates the saved abbreviation.
const compactTags = new Map<string, string>([
	["웹", "Web"], ["플러그인", "Plugin"], ["픽셀아트", "Pixel"], ["앱", "App"],
	["브라우저 확장", "Ext"], ["데이터베이스", "DB"], ["SNS", "SNS"], ["UI·UX", "UI/UX"],
]);

export function sidebarTitle(title: string, locale: string, names?: unknown, id = "workspace") {
	if (names && typeof names === "object" && Object.hasOwn(names, id)) {
		const entry = (names as Record<string, unknown>)[id];
		if (Array.isArray(entry) && entry[0] === title && typeof entry[1] === "string" &&
			entry[1].trim() && entry[1].length <= 100 && !/[\r\n]/.test(entry[1])) title = entry[1];
	}
	const parts = /^\[([^\]]+)\]\s+(.+)$/.exec(title);
	if (!parts) return title;
	const [, tag, body] = parts;
	const key = byLabel.get(tag)?.[0];
	if (!key) return displayTitle(title, locale);
	const prefix = compactTags.get(key) ?? taskLabel(key, locale);
	let text = body;
	// Remove a duplicate category at a word boundary, never a version or a project name.
	const labels = [tag, key, prefix].filter((word): word is string => !!word);
	for (const word of labels) {
		if (body.startsWith(word + " ")) { text = body.slice(word.length + 1).trim(); break; }
		if (body.endsWith(" " + word)) { text = body.slice(0, -word.length).trim(); break; }
	}
	if (!text || labels.includes(text)) return body;
	return "[" + prefix + "] " + text;
}
