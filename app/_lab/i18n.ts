"use client";

import { usePrefs } from "./store";

export interface Lang {
  code: string;
  native: string;
  english: string;
  rtl?: boolean;
}

export const LANGS: Lang[] = [
  { code: "en", native: "English", english: "English" },
  { code: "es", native: "Español", english: "Spanish" },
  { code: "fr", native: "Français", english: "French" },
  { code: "de", native: "Deutsch", english: "German" },
  { code: "pt", native: "Português", english: "Portuguese" },
  { code: "ru", native: "Русский", english: "Russian" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "ja", native: "日本語", english: "Japanese" },
  { code: "zh", native: "简体中文", english: "Chinese" },
  { code: "ar", native: "العربية", english: "Arabic", rtl: true },
  { code: "he", native: "עברית", english: "Hebrew", rtl: true },
];

const en = {
  learn: "Learn",
  practice: "Practice",
  designLab: "Design Lab",
  cheatsheets: "Cheatsheets",
  docs: "Docs",
  playbooks: "Playbooks",
  search: "Search lessons…",
  worldMap: "Home",
  lessons: "lessons",
  back: "Back",
  next: "Next",
  play: "Play",
  pause: "Pause",
  replay: "Replay",
  reset: "Reset",
  step: "Step",
  nextLesson: "Next lesson",
  nextProtocol: "Next protocol",
  finish: "Finish",
  stepOf: "Step",
  stage: "Stage",
  youllLearn: "You'll learn",
  takeaways: "Key takeaways",
  inThisLesson: "In this lesson",
  packetFlow: "Packet flow",
  packetDecode: "Packet decode",
  overview: "Protocol overview",
  network: "Network",
  sequence: "Sequence",
  diagramOnly: "Diagram only",
  fullscreen: "Fullscreen",
  shortcuts: "Keyboard shortcuts",
  close: "Close",
  language: "Language",
  all: "All",
  core: "Core",
  application: "Application",
  security: "Security",
  osiLayer: "OSI layer",
  noMatch: "Nothing matches",
  done: "done",
  keyIdea: "Key idea",
  tip: "Tip",
  watchOut: "Watch out",
  protocolList: "Protocol list",
  searchProtocols: "Search protocols",
  light: "Switch to light theme",
  dark: "Switch to dark theme",
  score: "Score",
  check: "Check answer",
  nextQuestion: "Next question",
  tryAgain: "Try again",
  correct: "Correct",
  notQuite: "Not quite",
  allTopics: "All topics",
  skipToContent: "Skip to content",
} as const;

export type Key = keyof typeof en;

const t_: Record<string, Partial<Record<Key, string>>> = {
  es: { learn: "Aprender", practice: "Practicar", designLab: "Laboratorio", cheatsheets: "Resúmenes", docs: "Guías", playbooks: "Guías visuales", search: "Buscar lecciones…", worldMap: "Inicio", lessons: "lecciones", back: "Atrás", next: "Siguiente", play: "Reproducir", pause: "Pausa", replay: "Repetir", reset: "Reiniciar", step: "Paso", nextLesson: "Siguiente lección", nextProtocol: "Siguiente protocolo", finish: "Terminar", stepOf: "Paso", stage: "Etapa", youllLearn: "Aprenderás", takeaways: "Ideas clave", inThisLesson: "En esta lección", packetFlow: "Flujo de paquetes", packetDecode: "Decodificación del paquete", overview: "Resumen del protocolo", network: "Red", sequence: "Secuencia", diagramOnly: "Solo diagrama", fullscreen: "Pantalla completa", shortcuts: "Atajos de teclado", close: "Cerrar", language: "Idioma", all: "Todos", core: "Núcleo", application: "Aplicación", security: "Seguridad", osiLayer: "Capa OSI", noMatch: "Sin resultados para", done: "hecho", keyIdea: "Idea clave", tip: "Consejo", watchOut: "Cuidado", protocolList: "Lista de protocolos", searchProtocols: "Buscar protocolos", light: "Cambiar a tema claro", dark: "Cambiar a tema oscuro", score: "Puntuación", check: "Comprobar", nextQuestion: "Siguiente pregunta", tryAgain: "Reintentar", correct: "Correcto", notQuite: "No del todo", allTopics: "Todos los temas", skipToContent: "Saltar al contenido" },
  fr: { learn: "Apprendre", practice: "S'entraîner", designLab: "Labo de conception", cheatsheets: "Aide-mémoire", docs: "Guides", playbooks: "Playbooks", search: "Rechercher des leçons…", worldMap: "Accueil", lessons: "leçons", back: "Retour", next: "Suivant", play: "Lecture", pause: "Pause", replay: "Rejouer", reset: "Réinitialiser", step: "Étape", nextLesson: "Leçon suivante", nextProtocol: "Protocole suivant", finish: "Terminer", stepOf: "Étape", stage: "Phase", youllLearn: "Vous apprendrez", takeaways: "À retenir", inThisLesson: "Dans cette leçon", packetFlow: "Flux de paquets", packetDecode: "Décodage du paquet", overview: "Aperçu du protocole", network: "Réseau", sequence: "Séquence", diagramOnly: "Schéma seul", fullscreen: "Plein écran", shortcuts: "Raccourcis clavier", close: "Fermer", language: "Langue", all: "Tous", core: "Cœur", application: "Application", security: "Sécurité", osiLayer: "Couche OSI", noMatch: "Aucun résultat pour", done: "terminé", keyIdea: "Idée clé", tip: "Astuce", watchOut: "Attention", protocolList: "Liste des protocoles", searchProtocols: "Rechercher des protocoles", light: "Passer au thème clair", dark: "Passer au thème sombre", score: "Score", check: "Vérifier", nextQuestion: "Question suivante", tryAgain: "Réessayer", correct: "Correct", notQuite: "Pas tout à fait", allTopics: "Tous les sujets", skipToContent: "Aller au contenu" },
  de: { learn: "Lernen", practice: "Üben", designLab: "Design-Labor", cheatsheets: "Spickzettel", docs: "Leitfäden", playbooks: "Playbooks", search: "Lektionen suchen…", worldMap: "Startseite", lessons: "Lektionen", back: "Zurück", next: "Weiter", play: "Abspielen", pause: "Pause", replay: "Wiederholen", reset: "Zurücksetzen", step: "Schritt", nextLesson: "Nächste Lektion", nextProtocol: "Nächstes Protokoll", finish: "Fertig", stepOf: "Schritt", stage: "Phase", youllLearn: "Das lernst du", takeaways: "Das Wichtigste", inThisLesson: "In dieser Lektion", packetFlow: "Paketfluss", packetDecode: "Paket-Dekodierung", overview: "Protokollübersicht", network: "Netzwerk", sequence: "Sequenz", diagramOnly: "Nur Diagramm", fullscreen: "Vollbild", shortcuts: "Tastenkürzel", close: "Schließen", language: "Sprache", all: "Alle", core: "Kern", application: "Anwendung", security: "Sicherheit", osiLayer: "OSI-Schicht", noMatch: "Keine Treffer für", done: "erledigt", keyIdea: "Kernidee", tip: "Tipp", watchOut: "Achtung", protocolList: "Protokollliste", searchProtocols: "Protokolle suchen", light: "Zum hellen Design wechseln", dark: "Zum dunklen Design wechseln", score: "Punkte", check: "Antwort prüfen", nextQuestion: "Nächste Frage", tryAgain: "Nochmal", correct: "Richtig", notQuite: "Nicht ganz", allTopics: "Alle Themen", skipToContent: "Zum Inhalt springen" },
  pt: { learn: "Aprender", practice: "Praticar", designLab: "Laboratório", cheatsheets: "Resumos", docs: "Guias", playbooks: "Playbooks", search: "Pesquisar lições…", worldMap: "Início", lessons: "lições", back: "Voltar", next: "Próximo", play: "Reproduzir", pause: "Pausar", replay: "Repetir", reset: "Reiniciar", step: "Passo", nextLesson: "Próxima lição", nextProtocol: "Próximo protocolo", finish: "Concluir", stepOf: "Passo", stage: "Etapa", youllLearn: "Você vai aprender", takeaways: "Pontos-chave", inThisLesson: "Nesta lição", packetFlow: "Fluxo de pacotes", packetDecode: "Decodificação do pacote", overview: "Visão geral do protocolo", network: "Rede", sequence: "Sequência", diagramOnly: "Só o diagrama", fullscreen: "Tela cheia", shortcuts: "Atalhos de teclado", close: "Fechar", language: "Idioma", all: "Todos", core: "Núcleo", application: "Aplicação", security: "Segurança", osiLayer: "Camada OSI", noMatch: "Nada encontrado para", done: "feito", keyIdea: "Ideia-chave", tip: "Dica", watchOut: "Atenção", protocolList: "Lista de protocolos", searchProtocols: "Pesquisar protocolos", light: "Mudar para tema claro", dark: "Mudar para tema escuro", score: "Pontuação", check: "Verificar", nextQuestion: "Próxima pergunta", tryAgain: "Tentar de novo", correct: "Correto", notQuite: "Quase", allTopics: "Todos os tópicos", skipToContent: "Ir para o conteúdo" },
  ru: { learn: "Учиться", practice: "Практика", designLab: "Лаборатория", cheatsheets: "Шпаргалки", docs: "Статьи", playbooks: "Практикумы", search: "Поиск уроков…", worldMap: "Главная", lessons: "уроков", back: "Назад", next: "Далее", play: "Пуск", pause: "Пауза", replay: "Повторить", reset: "Сброс", step: "Шаг", nextLesson: "Следующий урок", nextProtocol: "Следующий протокол", finish: "Готово", stepOf: "Шаг", stage: "Этап", youllLearn: "Вы узнаете", takeaways: "Главное", inThisLesson: "В этом уроке", packetFlow: "Поток пакетов", packetDecode: "Разбор пакета", overview: "Обзор протокола", network: "Сеть", sequence: "Последовательность", diagramOnly: "Только схема", fullscreen: "Во весь экран", shortcuts: "Горячие клавиши", close: "Закрыть", language: "Язык", all: "Все", core: "Базовые", application: "Прикладные", security: "Безопасность", osiLayer: "Уровень OSI", noMatch: "Ничего не найдено:", done: "пройдено", keyIdea: "Ключевая идея", tip: "Совет", watchOut: "Осторожно", protocolList: "Список протоколов", searchProtocols: "Поиск протоколов", light: "Светлая тема", dark: "Тёмная тема", score: "Счёт", check: "Проверить", nextQuestion: "Следующий вопрос", tryAgain: "Ещё раз", correct: "Верно", notQuite: "Не совсем", allTopics: "Все темы", skipToContent: "К содержимому" },
  hi: { learn: "सीखें", practice: "अभ्यास", designLab: "डिज़ाइन लैब", cheatsheets: "चीटशीट", docs: "गाइड", playbooks: "प्लेबुक", search: "पाठ खोजें…", worldMap: "होम", lessons: "पाठ", back: "पीछे", next: "आगे", play: "चलाएँ", pause: "रोकें", replay: "फिर चलाएँ", reset: "रीसेट", step: "चरण", nextLesson: "अगला पाठ", nextProtocol: "अगला प्रोटोकॉल", finish: "समाप्त", stepOf: "चरण", stage: "चरण", youllLearn: "आप सीखेंगे", takeaways: "मुख्य बातें", inThisLesson: "इस पाठ में", packetFlow: "पैकेट प्रवाह", packetDecode: "पैकेट डिकोड", overview: "प्रोटोकॉल अवलोकन", network: "नेटवर्क", sequence: "अनुक्रम", diagramOnly: "केवल आरेख", fullscreen: "पूर्ण स्क्रीन", shortcuts: "कीबोर्ड शॉर्टकट", close: "बंद करें", language: "भाषा", all: "सभी", core: "मूल", application: "एप्लिकेशन", security: "सुरक्षा", osiLayer: "OSI परत", noMatch: "कोई परिणाम नहीं:", done: "पूर्ण", keyIdea: "मुख्य विचार", tip: "सुझाव", watchOut: "सावधान", protocolList: "प्रोटोकॉल सूची", searchProtocols: "प्रोटोकॉल खोजें", light: "लाइट थीम", dark: "डार्क थीम", score: "स्कोर", check: "जाँचें", nextQuestion: "अगला प्रश्न", tryAgain: "फिर कोशिश करें", correct: "सही", notQuite: "लगभग", allTopics: "सभी विषय", skipToContent: "सामग्री पर जाएँ" },
  ja: { learn: "学ぶ", practice: "練習", designLab: "デザインラボ", cheatsheets: "チートシート", docs: "ガイド", playbooks: "プレイブック", search: "レッスンを検索…", worldMap: "ホーム", lessons: "レッスン", back: "戻る", next: "次へ", play: "再生", pause: "一時停止", replay: "もう一度", reset: "リセット", step: "ステップ", nextLesson: "次のレッスン", nextProtocol: "次のプロトコル", finish: "完了", stepOf: "ステップ", stage: "段階", youllLearn: "学べること", takeaways: "ポイント", inThisLesson: "このレッスン", packetFlow: "パケットの流れ", packetDecode: "パケット解析", overview: "プロトコル概要", network: "ネットワーク", sequence: "シーケンス", diagramOnly: "図のみ", fullscreen: "全画面", shortcuts: "キーボードショートカット", close: "閉じる", language: "言語", all: "すべて", core: "基盤", application: "アプリケーション", security: "セキュリティ", osiLayer: "OSI層", noMatch: "一致なし:", done: "完了", keyIdea: "重要な考え方", tip: "ヒント", watchOut: "注意", protocolList: "プロトコル一覧", searchProtocols: "プロトコルを検索", light: "ライトテーマに切替", dark: "ダークテーマに切替", score: "スコア", check: "答え合わせ", nextQuestion: "次の問題", tryAgain: "もう一度", correct: "正解", notQuite: "おしい", allTopics: "すべてのトピック", skipToContent: "本文へ移動" },
  zh: { learn: "学习", practice: "练习", designLab: "设计实验室", cheatsheets: "速查表", docs: "文档", playbooks: "实战手册", search: "搜索课程…", worldMap: "首页", lessons: "节课", back: "上一步", next: "下一步", play: "播放", pause: "暂停", replay: "重播", reset: "重置", step: "单步", nextLesson: "下一课", nextProtocol: "下一个协议", finish: "完成", stepOf: "步骤", stage: "阶段", youllLearn: "你将学到", takeaways: "要点", inThisLesson: "本课内容", packetFlow: "数据包流", packetDecode: "数据包解析", overview: "协议概览", network: "网络", sequence: "时序图", diagramOnly: "仅图表", fullscreen: "全屏", shortcuts: "键盘快捷键", close: "关闭", language: "语言", all: "全部", core: "核心", application: "应用", security: "安全", osiLayer: "OSI 层", noMatch: "没有匹配：", done: "已完成", keyIdea: "核心思想", tip: "提示", watchOut: "注意", protocolList: "协议列表", searchProtocols: "搜索协议", light: "切换到浅色主题", dark: "切换到深色主题", score: "得分", check: "检查答案", nextQuestion: "下一题", tryAgain: "重试", correct: "正确", notQuite: "不太对", allTopics: "全部主题", skipToContent: "跳到内容" },
  ar: { learn: "تعلّم", practice: "تدريب", designLab: "مختبر التصميم", cheatsheets: "ملخصات", docs: "الأدلة", playbooks: "أدلة تطبيقية", search: "ابحث في الدروس…", worldMap: "الرئيسية", lessons: "درس", back: "رجوع", next: "التالي", play: "تشغيل", pause: "إيقاف مؤقت", replay: "إعادة", reset: "إعادة ضبط", step: "خطوة", nextLesson: "الدرس التالي", nextProtocol: "البروتوكول التالي", finish: "إنهاء", stepOf: "الخطوة", stage: "المرحلة", youllLearn: "ستتعلم", takeaways: "أهم النقاط", inThisLesson: "في هذا الدرس", packetFlow: "تدفق الحزم", packetDecode: "فك ترميز الحزمة", overview: "نظرة عامة على البروتوكول", network: "الشبكة", sequence: "التسلسل", diagramOnly: "المخطط فقط", fullscreen: "ملء الشاشة", shortcuts: "اختصارات لوحة المفاتيح", close: "إغلاق", language: "اللغة", all: "الكل", core: "الأساسية", application: "التطبيقات", security: "الأمان", osiLayer: "طبقة OSI", noMatch: "لا نتائج لـ", done: "تم", keyIdea: "فكرة أساسية", tip: "نصيحة", watchOut: "انتبه", protocolList: "قائمة البروتوكولات", searchProtocols: "ابحث عن بروتوكول", light: "التبديل إلى السمة الفاتحة", dark: "التبديل إلى السمة الداكنة", score: "النتيجة", check: "تحقق", nextQuestion: "السؤال التالي", tryAgain: "حاول مجددًا", correct: "صحيح", notQuite: "ليس تمامًا", allTopics: "كل المواضيع", skipToContent: "انتقل إلى المحتوى" },
  he: { learn: "למידה", practice: "תרגול", designLab: "מעבדת תכנון", cheatsheets: "דפי עזר", docs: "מדריכים", playbooks: "פלייבוקים", search: "חיפוש שיעורים…", worldMap: "בית", lessons: "שיעורים", back: "חזרה", next: "הבא", play: "הפעל", pause: "השהה", replay: "הפעל שוב", reset: "איפוס", step: "צעד", nextLesson: "השיעור הבא", nextProtocol: "הפרוטוקול הבא", finish: "סיום", stepOf: "שלב", stage: "שלב", youllLearn: "מה תלמדו", takeaways: "עיקרי הדברים", inThisLesson: "בשיעור זה", packetFlow: "זרימת חבילות", packetDecode: "פענוח חבילה", overview: "סקירת הפרוטוקול", network: "רשת", sequence: "רצף", diagramOnly: "תרשים בלבד", fullscreen: "מסך מלא", shortcuts: "קיצורי מקלדת", close: "סגירה", language: "שפה", all: "הכול", core: "ליבה", application: "אפליקציה", security: "אבטחה", osiLayer: "שכבת OSI", noMatch: "אין תוצאות עבור", done: "הושלם", keyIdea: "רעיון מרכזי", tip: "טיפ", watchOut: "שימו לב", protocolList: "רשימת פרוטוקולים", searchProtocols: "חיפוש פרוטוקולים", light: "מעבר לערכת נושא בהירה", dark: "מעבר לערכת נושא כהה", score: "ציון", check: "בדיקה", nextQuestion: "השאלה הבאה", tryAgain: "נסו שוב", correct: "נכון", notQuite: "לא בדיוק", allTopics: "כל הנושאים", skipToContent: "דלג לתוכן" },
};

export function translate(lang: string, key: Key): string {
  return t_[lang]?.[key] ?? en[key];
}

/** useT(): translate UI chrome into the reader's language. Lesson prose stays in English. */
export function useT() {
  const { lang } = usePrefs();
  return (key: Key) => translate(lang, key);
}

export const isRtl = (lang: string) => Boolean(LANGS.find((l) => l.code === lang)?.rtl);
