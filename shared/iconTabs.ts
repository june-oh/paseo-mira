// The capsules of the icon picker. Each one shows a few titled groups, not the whole list.
export const WORK_TAB = "기본";

// Every topic and category is in one group.
export const WORK_GROUPS: Record<string, string[]> = {
	"개발": ["cat:개발", "cat:코드 리뷰", "cat:디버깅", "cat:테스트", "cat:리팩터링", "cat:성능 개선", "cat:배포", "cat:모니터링", "cat:프론트엔드", "cat:백엔드", "cat:데이터베이스", "cat:API", "cat:MCP", "cat:연동", "cat:자동화", "cat:웹", "cat:앱", "topic:앱 모음", "cat:랜딩 페이지", "cat:비교 사이트", "cat:플러그인", "topic:확장 프로그램", "cat:브라우저 확장", "cat:스킬", "cat:에이전트", "cat:학습", "cat:모델 평가", "cat:설정"],
	"문서·업무": ["cat:업무", "topic:프로젝트", "cat:문서", "cat:글쓰기", "cat:보고서", "topic:주간보고", "topic:업무 기록", "cat:업무 기록", "cat:브리핑", "topic:발표", "cat:발표", "cat:번역", "topic:추천서", "cat:추천서", "topic:연구", "cat:연구", "cat:논문", "topic:자료 조사", "cat:자료 조사", "cat:조사", "topic:문서 검증", "cat:위변조 탐지", "cat:메일"],
	"디자인·미디어": ["cat:디자인", "cat:로고", "cat:UI·UX", "cat:일러스트", "cat:픽셀아트", "cat:애니메이션", "cat:영상", "cat:영상 편집", "topic:음성", "cat:음성", "cat:음성인식", "cat:음성합성"],
	"일상": ["cat:일정", "cat:여행", "cat:장소 검색", "cat:지도", "cat:쇼핑", "cat:SNS", "topic:생일", "topic:자동차", "topic:결혼식"],
};

// Capsule -> groups of SERVICE_GROUPS.
export const LOGO_TABS: Record<string, string[]> = {
	"AI": ["AI·에이전트", "ML·GPU"],
	"개발": ["언어", "웹", "개발 도구"],
	"앱·클라우드": ["앱·OS", "클라우드", "데이터"],
	"업무": ["문서·업무", "메일·소통", "연구·교육"],
	"디자인·미디어": ["디자인", "미디어"],
	"일상": ["일상", "소셜", "검색·웹브라우저"],
};

// The capsule that holds an icon. A logo that no group lists opens the first capsule.
export function tabOf(icon: string | null, groups: Record<string, string[]>) {
	if (!icon?.startsWith("brand:")) return WORK_TAB;
	const slug = icon.slice(6).toLowerCase();
	return Object.keys(LOGO_TABS).find((tab) => LOGO_TABS[tab].some((group) => groups[group]?.includes(slug))) ?? WORK_TAB;
}

// Several names share one drawing. Show each drawing once, and keep the one that is in use.
export function onePerDrawing(keys: string[], drawing: (key: string) => string, inUse: string | null) {
	const shown = new Map<string, string>();
	for (const key of keys) if (!shown.has(drawing(key)) || key === inUse) shown.set(drawing(key), key);
	return [...shown.values()];
}
