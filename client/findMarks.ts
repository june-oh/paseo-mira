const aliases: Record<string, string> = {
	cplusplus: "cpp 씨플플 씨쁠쁠 c++", csharp: "c# 씨샵", python: "파이썬 py パイソン", java: "자바", javascript: "자바스크립트 js",
	pytorch: "파이토치 토치 torch パイトーチ", nvidia: "cuda 엔비디아 쿠다 英伟达 エヌビディア gpu cudnn tensorrt", tensorflow: "텐서플로우",
	html5: "html 웹페이지", css3: "css 스타일", claude: "클로드 앤트로픽 クロード", claudecode: "클로드 코드", openai: "챗지피티 오픈AI chatgpt gpt",
	codex: "코덱스 openai gpt", googlegemini: "제미나이 구글 gemini ジェミニ 谷歌", huggingface: "허깅페이스", github: "깃허브 깃헙",
	visualstudiocode: "vscode vs code", confluence: "컨플 컨플루언스", githubcopilot: "코파일럿",
	kakaotalk: "카톡 카카오톡", naver: "네이버", instagram: "인스타그램", youtube: "유튜브", figma: "피그마",
	notion: "노션", microsoftword: "워드", microsoftexcel: "엑셀", microsoftpowerpoint: "ppt 파워포인트",
	googlemaps: "지도 여행", airbnb: "숙소 여행", googlecalendar: "일정 달력 캘린더", spotify: "음악",
};
const normalized = (value: string) => value.toLowerCase().replace(/[\s·.\-_/]/g, "");

export function findMarks(groups: Record<string, string[]>, brands: Record<string, { label: string }>, filter: string, query: string, display: (key: string) => string = key => key) {
	const needle = normalized(query);
	return Object.entries(groups).flatMap(([category, ids]) =>
		filter && filter !== category ? [] : ids.filter((id) =>
			[id, brands[id].label, category, display(category), aliases[id] ?? ""].some((part) => normalized(part).includes(needle))));
}
