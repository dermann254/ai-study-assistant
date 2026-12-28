import { getTargetLanguageConfig, type ExamBoardConfig } from "@/lib/languages";
import type { MockExamLevel, MockExamPaper, MockExamQuestion, MockExamBlank } from "@/types/mock-exam";

type RQ = [question: string, options: string[], correct: number, explanation: string];
type RB = [options: string[], correct: number, explanation: string];

interface RawPaper {
  passageTitle: string;
  passageText: string;
  readingQuestions: RQ[];
  gapTitle: string;
  gapText: string;
  blanks: RB[];
  audioTitle: string;
  transcript: string;
  listeningQuestions: RQ[];
  writingTitle: string;
  writingScenario: string;
  bulletPoints: string[];
  minWords: number;
  maxWords: number;
  sampleModelAnswer: string;
  part1Title: string;
  part1Scenario: string;
  discussionPoints: string[];
  part2Title: string;
  part2Topic: string;
  slidesOrPrompts: string[];
  usefulPhrases: string[];
}

export const DURATION: Record<MockExamLevel, number> = { A1: 60, A2: 70, B1: 90, B2: 110 };
const SPEAK: Record<MockExamLevel, { prep1: number; speak1: number; prep2: number; speak2: number }> = {
  A1: { prep1: 45, speak1: 90, prep2: 45, speak2: 90 },
  A2: { prep1: 60, speak1: 120, prep2: 60, speak2: 120 },
  B1: { prep1: 60, speak1: 180, prep2: 60, speak2: 180 },
  B2: { prep1: 90, speak1: 240, prep2: 90, speak2: 240 },
};

/* ------------------------------- GERMAN ------------------------------- */

const DE: Record<MockExamLevel, RawPaper> = {
  A1: {
    passageTitle: "Mein Tag",
    passageText:
      "Hallo! Ich heiße Lena und wohne in Köln. Ich arbeite in einem Café im Zentrum. Jeden Morgen stehe ich um sechs Uhr auf und fahre mit dem Fahrrad zur Arbeit. Das Café öffnet um acht Uhr. Mittags esse ich oft einen Salat oder ein Brot. Nach der Arbeit gehe ich einkaufen oder treffe meine Freundin Mia. Am Abend koche ich zu Hause und lerne Deutsch. Ich gehe um zehn Uhr ins Bett.",
    readingQuestions: [
      ["Wo wohnt Lena?", ["in Köln", "in Berlin", "in Hamburg", "in München"], 0, "Der Text sagt: „Ich wohne in Köln.“"],
      ["Wie fährt Lena zur Arbeit?", ["mit dem Bus", "mit dem Fahrrad", "mit dem Auto", "zu Fuß"], 1, "Der Text sagt: „Ich fahre mit dem Fahrrad zur Arbeit.“"],
      ["Wann öffnet das Café?", ["um sechs Uhr", "um sieben Uhr", "um acht Uhr", "um zehn Uhr"], 2, "Der Text sagt: „Das Café öffnet um acht Uhr.“"],
      ["Was macht Lena am Abend?", ["Sie geht einkaufen.", "Sie arbeitet im Café.", "Sie trifft Mia im Zentrum.", "Sie kocht und lernt Deutsch."], 3, "Am Abend kocht Lena zu Hause und lernt Deutsch."],
    ],
    gapTitle: "Im Café",
    gapText:
      "Lena arbeitet [1] einem Café. Das Café öffnet [2] acht Uhr. Mittags isst sie [3] Brot. Nach der Arbeit trifft sie [4] Freundin Mia. Am Abend [5] sie Deutsch.",
    blanks: [
      [["in", "an", "auf"], 0, "Mit einem Café sagt man: in einem Café."],
      [["um", "am", "im"], 0, "Uhrzeiten stehen mit der Präposition um."],
      [["ein", "einen", "einem"], 0, "Das Brot ist neuter. Im Akkusativ heißt es: ein Brot."],
      [["ihre", "ihr", "ihren"], 0, "Die Freundin ist feminin. Im Akkusativ heißt es: ihre Freundin."],
      [["lernt", "lernen", "lernst"], 0, "Lena ist sie. Die Verbform heißt: lernt."],
    ],
    audioTitle: "Am Kiosk",
    transcript:
      "Guten Tag! Was möchten Sie? — Ich möchte bitte ein Wasser und einen Apfel. — Sonst noch etwas? — Ja, ein Stück Kuchen. Wie viel kostet das? — Das macht sechs Euro fünfzig. — Hier bitte. — Danke schön!",
    listeningQuestions: [
      ["Was möchte die Person trinken?", ["ein Wasser", "einen Kaffee", "einen Tee", "eine Cola"], 0, "Die Person sagt: „Ich möchte bitte ein Wasser.“"],
      ["Was isst die Person noch?", ["einen Apfel und ein Stück Kuchen", "nur einen Apfel", "ein Brot", "eine Suppe"], 0, "Die Person bestellt ein Wasser, einen Apfel und ein Stück Kuchen."],
      ["Wie viel kostet alles?", ["fünf Euro fünfzig", "sechs Euro fünfzig", "sieben Euro", "sechzehn Euro"], 1, "Der Verkäufer sagt: „Das macht sechs Euro fünfzig.“"],
      ["Wo ist die Person?", ["im Kino", "im Kiosk", "im Zug", "im Krankenhaus"], 1, "Der Titel und der Dialog zeigen: Die Person kauft etwas an einem Kiosk."],
    ],
    writingTitle: "E-Mail an eine Freundin",
    writingScenario: "Du bist am Samstag in der Stadt. Schreibe deiner Freundin Mia eine E-Mail. Lade sie zum Kaffee ein.",
    bulletPoints: ["Sag hallo und frage, wie es Mia geht.", "Lade sie zu einem Kaffee am Samstag ein.", "Nenne Uhrzeit und Ort.", "Frage, ob sie Zeit hat."],
    minWords: 40,
    maxWords: 60,
    sampleModelAnswer:
      "Hallo Mia, wie geht es dir? Ich gehe am Samstag in die Stadt. Hast du Lust auf einen Kaffee? Wir treffen uns um 15 Uhr im Café am Markt. Schreib mir bitte, ob du Zeit hast. Liebe Grüße, Lena",
    part1Title: "Part 1: Gemeinsam planen — Picknick im Park",
    part1Scenario: "Du und dein Partner möchtet am Sonntag ein Picknick im Park machen. Plant das zusammen.",
    discussionPoints: ["Wann und wo treffen wir uns?", "Was bringt jeder mit?", "Wen laden wir ein?", "Was machen wir bei Regen?"],
    part2Title: "Part 2: Ein Thema präsentieren — Mein Hobby",
    part2Topic: "Mein Hobby",
    slidesOrPrompts: ["Welches Hobby hast du?", "Warum magst du es?", "Wann machst du es?", "Möchtest du ein neues Hobby lernen?"],
    usefulPhrases: ["Gute Idee!", "Was meinst du?", "Ich kann ... mitbringen.", "Wollen wir ...?", "Das finde ich toll.", "Meiner Meinung nach ..."],
  },
  A2: {
    passageTitle: "Ein Wochenende in Hamburg",
    passageText:
      "Am Freitagabend ist Lena mit dem Zug nach Hamburg gefahren. Sie besucht ihre Cousine Anna, die seit zwei Jahren dort studiert. Am Samstagmorgen gehen sie zuerst zum Hafen. Lena macht viele Fotos von den großen Schiffen. Danach besichtigen sie die Elbphilharmonie. Das Gebäude ist modern und liegt direkt am Wasser. Zum Mittagessen isst Lena ein Fischbrötchen. Am Nachmittag gehen die beiden durch die Speicherstadt. Dort kauft Lena kleine Geschenke für ihre Familie. Am Sonntag muss sie früh zurückfahren. Sie ist müde, aber sehr glücklich.",
    readingQuestions: [
      ["Warum ist Lena nach Hamburg gefahren?", ["Sie möchte ihre Cousine besuchen.", "Sie arbeitet dort im Hafen.", "Sie studiert in Hamburg.", "Sie macht Urlaub am Meer."], 0, "Lena besucht ihre Cousine Anna."],
      ["Was macht Lena am Samstagmorgen?", ["Sie kauft Geschenke.", "Sie geht mit Anna zum Hafen.", "Sie fährt nach Hause.", "Sie isst in einem Restaurant."], 1, "Am Samstagmorgen gehen sie zuerst zum Hafen."],
      ["Wo liegt die Elbphilharmonie?", ["im Zentrum neben dem Bahnhof", "in der Speicherstadt", "direkt am Wasser", "außerhalb der Stadt"], 2, "Der Text sagt: „Das Gebäude ... liegt direkt am Wasser.“"],
      ["Wie fühlt sich Lena am Sonntag?", ["Sie ist wütend.", "Sie ist traurig.", "Sie hat Angst.", "Sie ist müde und glücklich."], 3, "Der letzte Satz sagt: „Sie ist müde, aber sehr glücklich.“"],
    ],
    gapTitle: "Lenas Wochenende in Hamburg",
    gapText:
      "Am Freitag [1] Lena mit dem Zug nach Hamburg. Ihre Cousine wohnt [2] zwei Jahren dort. Am Samstag [3] sie die Elbphilharmonie. Zum Mittagessen isst Lena [4] Fischbrötchen. Am Sonntag muss sie früh [5].",
    blanks: [
      [["fährt", "fahrt", "fahren"], 0, "Lena ist sie. Die Verbform heißt: fährt."],
      [["vor", "seit", "für"], 1, "seit zwei Jahren beschreibt eine Zeit, die bis jetzt dauert."],
      [["besichtigt", "besucht", "bucht"], 0, "Eine Sehenswürdigkeit besichtigt man."],
      [["ein", "einen", "einem"], 0, "Das Fischbrötchen ist neuter. Im Akkusativ heißt es: ein Fischbrötchen."],
      [["zurückfahren", "zurückfährt", "zurückfahre"], 0, "Nach dem Modalverb muss steht der Infinitiv am Satzende."],
    ],
    audioTitle: "Telefonanruf im Büro",
    transcript:
      "Guten Tag, hier ist Frau Meier von der Firma Sonnenlicht. Ich rufe wegen des Termins am Mittwoch an. Der Termin muss leider von zehn auf vierzehn Uhr verschoben werden. Bitte bringen Sie die Unterlagen für das neue Projekt mit. Der Besprechungsraum ist im dritten Stock. Wenn Sie Fragen haben, rufen Sie mich bitte unter der Nummer 55 21 an. Vielen Dank!",
    listeningQuestions: [
      ["Wer ruft an?", ["Herr Meier aus dem dritten Stock", "Frau Meier von der Firma Sonnenlicht", "Ein Kunde aus dem Projekt", "Die Rezeption"], 1, "Frau Meier stellt sich am Anfang vor."],
      ["Wann findet der Termin statt?", ["um 10 Uhr", "um 12 Uhr", "um 14 Uhr", "um 15 Uhr"], 2, "Der Termin wird von zehn auf vierzehn Uhr verschoben."],
      ["Was soll der Mann mitbringen?", ["seine Visitenkarte", "die Unterlagen für das neue Projekt", "einen Laptop", "einen Schlüssel"], 1, "Frau Meier bittet um die Unterlagen für das neue Projekt."],
      ["Wo ist der Besprechungsraum?", ["im ersten Stock", "im dritten Stock", "im Keller", "im Erdgeschoss"], 1, "Der Besprechungsraum ist im dritten Stock."],
    ],
    writingTitle: "E-Mail an den Vermieter",
    writingScenario: "Die Heizung in deiner Wohnung ist seit zwei Tagen kalt. Schreibe deinem Vermieter, Herrn Bauer, eine E-Mail.",
    bulletPoints: ["Beschreibe das Problem mit der Heizung.", "Sag, seit wann das Problem besteht.", "Bitte um eine schnelle Reparatur.", "Nenne eine Zeit, in der du zu Hause bist."],
    minWords: 60,
    maxWords: 80,
    sampleModelAnswer:
      "Sehr geehrter Herr Bauer, ich schreibe Ihnen, weil meine Heizung seit zwei Tagen nicht funktioniert. Die Wohnung ist sehr kalt, besonders am Abend. Könnten Sie bitte so schnell wie möglich einen Handwerker schicken? Ich bin am Montag und Dienstag ab 16 Uhr zu Hause. Bitte geben Sie mir kurz Bescheid, wann die Reparatur möglich ist. Mit freundlichen Grüßen, Lena Hoffmann",
    part1Title: "Part 1: Gemeinsam planen — Geburtstagsfeier für einen Freund",
    part1Scenario: "Dein Freund Paul hat am Samstag Geburtstag. Plant mit eurem Partner eine Überraschungsparty.",
    discussionPoints: ["Wo und wann feiern wir?", "Wen laden wir ein?", "Was essen und trinken wir?", "Welches Geschenk kaufen wir?"],
    part2Title: "Part 2: Ein Thema präsentieren — Handys im Alltag",
    part2Topic: "Handys im Alltag",
    slidesOrPrompts: ["Wie oft benutzt du dein Handy?", "Welche Vorteile haben Handys?", "Welche Probleme gibt es?", "Was ist deine Meinung?"],
    usefulPhrases: ["Was hältst du davon?", "Ich schlage vor, dass ...", "Das ist eine gute Idee.", "Ein Vorteil ist, dass ...", "Meiner Meinung nach ...", "Fassen wir zusammen."],
  },
  B1: {
    passageTitle: "Freiwilligenarbeit in der Stadt",
    passageText:
      "Immer mehr Menschen in deutschen Städten engagieren sich freiwillig. Ein gutes Beispiel ist der Verein „Hilfe im Viertel“ in Leipzig. Der Verein wurde vor fünf Jahren gegründet und hat heute über achtzig Mitglieder. Jede Woche treffen sich die Freiwilligen im Stadtteilbüro, um neue Projekte zu planen. Im Sommer organisieren sie zum Beispiel Nachbarschaftsfeste oder Reparaturcafés, bei denen alte Geräte gemeinsam repariert werden. Im Winter helfen sie älteren Menschen beim Einkaufen und begleiten sie zu Arztterminen. Viele Mitglieder sagen, dass sie durch die Arbeit neue Freunde gefunden haben. Besonders junge Leute nutzen das Angebot, um praktische Erfahrungen zu sammeln. Wer mitmachen möchte, braucht keine besonderen Kenntnisse. Ein kurzes Gespräch im Büro reicht aus. Die nächste Informationsveranstaltung findet am 15. März um 18 Uhr im Bürgerhaus statt. Auch die Stadt unterstützt den Verein mit kleinen Zuschüssen für Material und Räume. Die Ehrenamtlichen entscheiden selbst, welche Projekte sie umsetzen wollen. Dadurch bleibt die Arbeit abwechslungsreich und die Motivation hoch. Wer wenig Zeit hat, kann auch nur einmal im Monat helfen. Besonders beliebt ist das Reparaturcafé, das jeden ersten Samstag im Monat öffnet.",
    readingQuestions: [
      ["Seit wann gibt es den Verein?", ["seit einem Jahr", "seit fünf Jahren", "seit zehn Jahren", "seit achtzig Jahren"], 1, "Der Verein wurde vor fünf Jahren gegründet."],
      ["Was machen die Freiwilligen im Winter?", ["Sie organisieren Nachbarschaftsfeste.", "Sie reparieren alte Geräte.", "Sie helfen älteren Menschen beim Einkaufen.", "Sie bauen ein Bürgerhaus."], 2, "Im Winter helfen sie älteren Menschen beim Einkaufen und begleiten sie zu Arztterminen."],
      ["Warum machen besonders junge Leute mit?", ["Sie möchten Geld verdienen.", "Sie möchten praktische Erfahrungen sammeln.", "Sie suchen eine Wohnung.", "Sie brauchen einen Sprachkurs."], 1, "Junge Leute nutzen das Angebot, um praktische Erfahrungen zu sammeln."],
      ["Was braucht man, um mitzumachen?", ["eine Ausbildung als Handwerker", "viel Zeit jeden Tag", "besondere Kenntnisse", "nur ein kurzes Gespräch im Büro"], 3, "Wer mitmachen möchte, braucht keine besonderen Kenntnisse. Ein kurzes Gespräch reicht aus."],
    ],
    gapTitle: "Ein Verein stellt sich vor",
    gapText:
      "Der Verein „Hilfe im Viertel“ [1] vor fünf Jahren gegründet. Die Freiwilligen treffen sich jede Woche, [2] neue Projekte zu planen. Im Winter helfen sie älteren Menschen [3] Einkaufen. Wer mitmachen möchte, [4] keine besonderen Kenntnisse. Die nächste Veranstaltung findet [5] 15. März statt.",
    blanks: [
      [["wurde", "wird", "war"], 0, "Passiv im Präteritum mit Singular: wurde gegründet."],
      [["um", "damit", "weil"], 0, "um ... zu + Infinitiv beschreibt einen Zweck."],
      [["beim", "zum", "am"], 0, "beim Einkaufen bedeutet: während des Einkaufens."],
      [["braucht", "brauchen", "gebraucht"], 0, "Wer ist Singular. Die Verbform heißt: braucht."],
      [["am", "im", "um"], 0, "Ein Datum steht mit der Präposition am."],
    ],
    audioTitle: "Radiointerview mit Frau Berger",
    transcript:
      "Moderator: Frau Berger, Sie koordinieren das Reparaturcafé in Leipzig. Wie viele Besucher kommen jeden Monat? — Frau Berger: Meistens zwischen vierzig und sechzig Personen. Viele bringen kaputte Toaster oder Fahrräder mit. — Moderator: Und wie viele Helfer brauchen Sie? — Frau Berger: Wir haben zwölf feste Helfer, aber wir suchen immer neue Leute, besonders für Elektronik. — Moderator: Was kostet die Reparatur? — Frau Berger: Die Hilfe ist kostenlos. Die Besucher zahlen nur für Ersatzteile. — Moderator: Wann ist das nächste Café? — Frau Berger: Am ersten Samstag im Mai, von zehn bis vierzehn Uhr.",
    listeningQuestions: [
      ["Wie viele Besucher kommen meistens?", ["zwischen zwölf und zwanzig", "zwischen vierzig und sechzig", "über hundert", "genau achtzig"], 1, "Frau Berger sagt: „Meistens zwischen vierzig und sechzig Personen.“"],
      ["Welche Helfer sucht Frau Berger besonders?", ["für Elektronik", "für Kuchen", "für Fahrräder", "für die Werbung"], 0, "Sie suchen besonders neue Leute für Elektronik."],
      ["Was müssen die Besucher bezahlen?", ["die Reparatur", "einen Eintritt", "nur Ersatzteile", "gar nichts"], 2, "Die Hilfe ist kostenlos. Die Besucher zahlen nur für Ersatzteile."],
      ["Wann findet das nächste Reparaturcafé statt?", ["am ersten Freitag im Mai", "am ersten Samstag im Mai", "jeden Samstag im März", "am 15. März um 18 Uhr"], 1, "Frau Berger sagt: „Am ersten Samstag im Mai, von zehn bis vierzehn Uhr.“"],
    ],
    writingTitle: "Forumsbeitrag: Arbeiten im Homeoffice",
    writingScenario: "Du liest in einem Onlineforum einen Beitrag über das Arbeiten im Homeoffice. Schreibe einen Kommentar (80–100 Wörter) und beziehe dich auf die folgenden Punkte.",
    bulletPoints: ["Nenne einen Vorteil von Homeoffice.", "Nenne einen Nachteil.", "Beschreibe deine eigene Erfahrung oder die Erfahrung einer Person, die du kennst.", "Frage die anderen Forumsteilnehmer nach ihrer Meinung."],
    minWords: 80,
    maxWords: 100,
    sampleModelAnswer:
      "Ich arbeite seit zwei Jahren zwei Tage pro Woche im Homeoffice und möchte diese Zeit nicht mehr missen. Der größte Vorteil ist für mich, dass ich morgens keine Zeit im Stau verliere und ruhiger arbeiten kann. Allerdings fehlt mir manchmal der direkte Kontakt zu meinen Kollegen, denn wichtige Entscheidungen besprechen wir oft nur kurz am Telefon. Meiner Erfahrung nach hilft es, feste Arbeitszeiten und einen eigenen Arbeitsplatz zu Hause zu haben. Wie seht ihr das? Arbeitet ihr lieber im Büro oder zu Hause?",
    part1Title: "Part 1: Gemeinsam etwas planen — Klassenfahrt organisieren",
    part1Scenario: "Du und dein Partner organisiert eine zweitägige Klassenfahrt nach Dresden. Plant die Reise gemeinsam.",
    discussionPoints: ["Wie fahren wir und wo übernachten wir?", "Was wollen wir in Dresden besichtigen?", "Wie hoch ist unser Budget?", "Was machen wir am Abend?"],
    part2Title: "Part 2: Ein Thema präsentieren — Arbeiten von zu Hause",
    part2Topic: "Arbeiten von zu Hause",
    slidesOrPrompts: ["Welche Erfahrungen hast du mit Homeoffice?", "Welche Vorteile hat es?", "Welche Nachteile gibt es?", "Wie könnte die Zukunft der Arbeit aussehen?"],
    usefulPhrases: ["Ich würde vorschlagen, dass ...", "Was hältst du davon?", "Ein weiterer Vorteil ist ...", "Andererseits muss man beachten, dass ...", "Meiner Meinung nach ...", "Zusammenfassend würde ich sagen ..."],
  },
  B2: {
    passageTitle: "Die Rückkehr der Nachtzüge",
    passageText:
      "Jahrelang galten Nachtzüge in Europa als Auslaufmodell. Wer von Berlin nach Wien oder von Paris nach Nizza reisen wollte, nahm meistens das Flugzeug. Doch seit einigen Jahren erlebt der Schlafwagen eine überraschende Renaissance. Mehrere Bahnunternehmen haben neue Verbindungen angekündigt, und die Nachfrage wächst schneller als erwartet. Als Gründe nennen Experten vor allem das gestiegene Umweltbewusstsein und die Unzufriedenheit mit langen Wartezeiten an Flughäfen. Ein Nachtzug verursacht pro Passagier deutlich weniger Kohlendioxid als ein Inlandsflug. Zudem sparen Reisende die Kosten für ein Hotelzimmer, weil sie während der Fahrt schlafen. Allerdings ist das Angebot noch begrenzt: Tickets sind oft schnell ausverkauft, und nicht jede Strecke lässt sich profitabel betreiben. Kritiker weisen darauf hin, dass die Preise für Privatabteile inzwischen das Niveau von Flugtickets deutlich überschreiten können. Befürworter entgegnen, dass ein gut ausgebautes Nachtzugnetz nicht nur ökologisch sinnvoll, sondern auch ein Gewinn für den Tourismus in kleineren Städten sei. Ob sich der Trend langfristig durchsetzt, hängt davon ab, ob die Staaten bereit sind, in Schienen und grenzüberschreitende Verbindungen zu investieren. Fest steht: Die Vorstellung, abends in eine Kabine zu steigen und morgens in einer anderen Hauptstadt aufzuwachen, ist für viele Reisende wieder attraktiv geworden.",
    readingQuestions: [
      ["Warum wurde das Flugzeug früher oft bevorzugt?", ["weil Nachtzüge als veraltet galten", "weil Flüge teurer waren", "weil es keine Schlafwagen gab", "weil die Bahn streikte"], 0, "Der Text sagt: „Jahrelang galten Nachtzüge in Europa als Auslaufmodell.“"],
      ["Welche Ursache für den Trend nennen Experten?", ["sinkende Hotelpreise", "gestiegenes Umweltbewusstsein", "kürzere Flugzeiten", "billigere Bahntickets"], 1, "Als Gründe nennen Experten vor allem das gestiegene Umweltbewusstsein."],
      ["Welches Problem erwähnt der Text?", ["Nachtzüge sind immer leer.", "Tickets sind oft schnell ausverkauft.", "Flughäfen werden geschlossen.", "Es gibt zu viele Nachtzüge."], 1, "Der Text sagt: „Tickets sind oft schnell ausverkauft.“"],
      ["Wovon hängt die Zukunft des Nachtzugnetzes ab?", ["von den Investitionen der Staaten in die Schienen", "von der Anzahl der Fluggesellschaften", "von den Hotelpreisen", "von der Zahl der Touristen in Berlin"], 0, "Es hängt davon ab, ob die Staaten in Schienen und grenzüberschreitende Verbindungen investieren."],
    ],
    gapTitle: "Nachtzüge in Europa",
    gapText:
      "Nachtzüge [1] jahrelang als Auslaufmodell. Inzwischen [2] die Nachfrage jedoch schneller als erwartet. Ein Nachtzug verursacht deutlich weniger Kohlendioxid [3] ein Inlandsflug. Tickets sind allerdings oft schnell [4]. Ob sich der Trend durchsetzt, [5] davon ab, ob die Staaten in die Schienen investieren.",
    blanks: [
      [["galten", "galt", "gilt"], 0, "Das Subjekt Nachtzüge ist Plural. Die Form heißt: galten."],
      [["steigt", "steigert", "erhöht"], 0, "Die Nachfrage steigt bedeutet: Sie wird größer."],
      [["als", "wie", "denn"], 0, "Nach einem Komparativ (weniger) steht als."],
      [["ausverkauft", "verkauft", "bestellt"], 0, "ausverkauft bedeutet: Es gibt keine Tickets mehr."],
      [["hängt", "abhängen", "hängte"], 0, "Es hängt davon ab ... ist eine trennbare Verbform."],
    ],
    audioTitle: "Gespräch im Büro",
    transcript:
      "Herr Klein: Guten Morgen, Frau Novak. Ich habe gehört, dass Sie unsere Dienstreisen künftig anders planen möchten. — Frau Novak: Ja, genau. Die Geschäftsleitung möchte, dass wir bei Reisen unter sechshundert Kilometern stärker auf die Bahn setzen. — Herr Klein: Das klingt sinnvoll, aber einige Termine sind sehr früh am Morgen. — Frau Novak: Deshalb dürfen wir weiterhin fliegen, wenn der Termin vor neun Uhr beginnt. Wichtig ist, dass wir die Gründe in der Reisekostenabrechnung vermerken. — Herr Klein: Und was ist mit den Hotelkosten? — Frau Novak: Die bleiben gleich. Allerdings buchen wir ab sofort nur noch zentrale Hotels, um kurze Wege zu haben. — Herr Klein: Gut, ich informiere das Team heute Nachmittag.",
    listeningQuestions: [
      ["Was möchte die Geschäftsleitung ändern?", ["Sie möchte alle Flüge verbieten.", "Bei Reisen unter 600 km soll die Bahn genutzt werden.", "Die Hotelkosten sollen steigen.", "Frühtermine sollen abgeschafft werden."], 1, "Frau Novak sagt: „... bei Reisen unter sechshundert Kilometern stärker auf die Bahn setzen.“"],
      ["Wann darf man weiterhin fliegen?", ["wenn der Termin vor 9 Uhr beginnt", "wenn die Bahn Verspätung hat", "wenn der Kunde bezahlt", "wenn das Hotel zentral liegt"], 0, "Fliegen ist erlaubt, wenn der Termin vor neun Uhr beginnt."],
      ["Was muss in der Reisekostenabrechnung vermerkt werden?", ["die Hoteladresse", "die Namen der Kollegen", "die Gründe für die Reiseart", "die Dauer des Termins"], 2, "Die Gründe für die Reiseart müssen vermerkt werden."],
      ["Warum sollen nur zentrale Hotels gebucht werden?", ["weil sie billiger sind", "um kurze Wege zu haben", "weil das Team das wünscht", "weil die Bahn dort hält"], 1, "Frau Novak sagt: „... nur noch zentrale Hotels, um kurze Wege zu haben.“"],
    ],
    writingTitle: "Formelle E-Mail an die Stadtverwaltung",
    writingScenario: "In deinem Viertel fährt der letzte Nachtbus seit dem neuen Fahrplan schon um 22 Uhr. Du findest das problematisch. Schreibe eine formelle E-Mail an die Stadtverwaltung (120–150 Wörter).",
    bulletPoints: ["Nenne den Grund für dein Schreiben.", "Erkläre, welche Probleme der frühe Fahrplan verursacht.", "Mache einen konkreten Verbesserungsvorschlag.", "Bitte um eine Rückmeldung und Antwort."],
    minWords: 120,
    maxWords: 150,
    sampleModelAnswer:
      "Sehr geehrte Damen und Herren, ich schreibe Ihnen, weil der letzte Nachtbus in meinem Viertel seit der Umstellung des Fahrplans bereits um 22 Uhr abfährt. Ich arbeite im Krankenhaus und komme oft erst gegen 23 Uhr nach Hause. Seit der Änderung bin ich gezwungen, ein Taxi zu nehmen, was für mich eine erhebliche finanzielle Belastung darstellt. Auch ältere Menschen und Jugendliche, die abends Kurse besuchen, sind auf die Verbindung angewiesen. Ich möchte daher vorschlagen, die Linie 42 freitags und samstags bis mindestens 0 Uhr fahren zu lassen. Alternativ könnte ein Sammeltaxi eingerichtet werden. Bitte prüfen Sie diese Möglichkeiten und teilen Sie mir die Entscheidung mit. Mit freundlichen Grüßen, Lena Hoffmann",
    part1Title: "Part 1: Gemeinsam etwas planen — Betriebsausflug",
    part1Scenario: "Du und dein Partner plant einen Betriebsausflug für euer Team. Die Geschäftsleitung stellt ein Budget von 50 Euro pro Person zur Verfügung.",
    discussionPoints: ["Wohin soll der Ausflug gehen?", "Wie reisen wir und wann?", "Was essen wir gemeinsam?", "Welche Aktivität machen wir am Nachmittag?"],
    part2Title: "Part 2: Ein Thema präsentieren — Künstliche Intelligenz im Beruf",
    part2Topic: "Künstliche Intelligenz im Beruf",
    slidesOrPrompts: ["Wo begegnet dir künstliche Intelligenz im Alltag?", "Welche Chancen bieten solche Programme?", "Welche Risiken siehst du?", "Wie verändert sich die Arbeitswelt deiner Meinung nach?"],
    usefulPhrases: ["Ich möchte zunächst betonen, dass ...", "Einerseits ... andererseits ...", "Ein wesentlicher Vorteil liegt darin, dass ...", "Kritisch sehe ich hingegen ...", "Abschließend möchte ich festhalten, dass ...", "Wie stehen Sie dazu?"],
  },
};

/* ------------------------------- FRENCH ------------------------------- */

const FR: Record<MockExamLevel, RawPaper> = {
  A1: {
    passageTitle: "Ma semaine",
    passageText:
      "Je m'appelle Camille et j'habite à Lyon. Je suis étudiante et je travaille aussi dans une librairie. Le lundi et le mercredi, je vais à l'université le matin. L'après-midi, je travaille à la librairie jusqu'à dix-huit heures. Le soir, je dîne avec ma colocataire et nous regardons un film. Le samedi, j'aime faire les courses au marché avec ma mère. Ensuite, nous déjeunons dans un petit café près de la place. Le dimanche, je me repose et je lis un roman. J'aime beaucoup ma vie à Lyon.",
    readingQuestions: [
      ["Où habite Camille ?", ["à Paris", "à Lyon", "à Marseille", "à Nice"], 1, "Le texte dit : « j'habite à Lyon »."],
      ["Que fait Camille le lundi matin ?", ["Elle va à l'université.", "Elle travaille à la librairie.", "Elle fait les courses.", "Elle lit un roman."], 0, "Le lundi matin, elle va à l'université."],
      ["Quand travaille-t-elle à la librairie ?", ["le matin seulement", "le dimanche", "le lundi et le mercredi après-midi", "le samedi matin"], 2, "L'après-midi, elle travaille à la librairie, surtout le lundi et le mercredi."],
      ["Avec qui va-t-elle au marché ?", ["avec sa colocataire", "avec sa mère", "avec son père", "avec ses amis"], 1, "Le samedi, elle va au marché avec sa mère."],
    ],
    gapTitle: "Le samedi de Camille",
    gapText:
      "Le samedi, Camille va [1] marché avec sa mère. Elles [2] ensemble dans un petit café. Après, Camille achète des légumes [3] le dîner. Le dimanche, elle [4] repose et elle [5] un roman.",
    blanks: [
      [["au", "à", "du"], 0, "au marché est la contraction de à + le."],
      [["déjeunent", "déjeune", "déjeuner"], 0, "Le sujet est elles. La forme est déjeunent."],
      [["pour", "par", "dans"], 0, "pour le dîner exprime le but."],
      [["se", "s'", "ce"], 0, "Le verbe pronominal est se reposer. Devant r, on écrit se."],
      [["lit", "lire", "lis"], 0, "Avec elle, le présent de lire est lit."],
    ],
    audioTitle: "À la boulangerie",
    transcript:
      "Bonjour madame ! Qu'est-ce que je vous sers ? — Bonjour, je voudrais une baguette et deux croissants, s'il vous plaît. — Voilà. Et avec ceci ? — Un pain au chocolat, aussi. Ça fait combien ? — Alors, cela fait cinq euros vingt. — Voici six euros. — Merci, et voici la monnaie. Bonne journée ! — Merci, à vous aussi !",
    listeningQuestions: [
      ["Où se passe la scène ?", ["à la boulangerie", "au supermarché", "au café", "à la gare"], 0, "Le titre et le dialogue montrent une boulangerie."],
      ["Qu'achète le client ?", ["une baguette, deux croissants et un pain au chocolat", "trois baguettes", "un croissant et un café", "un gâteau au chocolat"], 0, "Le client commande une baguette, deux croissants et un pain au chocolat."],
      ["Combien coûte la commande ?", ["4,20 €", "5,20 €", "6,00 €", "5,00 €"], 1, "La vendeuse dit : « cela fait cinq euros vingt »."],
      ["Comment paie le client ?", ["par carte bancaire", "avec six euros", "avec un chèque", "il ne paie pas"], 1, "Le client dit : « Voici six euros. »"],
    ],
    writingTitle: "E-mail à une amie",
    writingScenario: "Tu vas au cinéma samedi avec des amis. Écris un e-mail à ta copine Léa pour l'inviter (40–60 mots).",
    bulletPoints: ["Dis bonjour et demande comment elle va.", "Invite-la au cinéma samedi.", "Donne l'heure et le nom du film.", "Demande-lui si elle est libre."],
    minWords: 40,
    maxWords: 60,
    sampleModelAnswer:
      "Salut Léa, comment ça va ? Samedi soir, je vais au cinéma avec Paul et Inès pour voir un nouveau film français. Tu veux venir avec nous ? La séance commence à 20 heures au cinéma du centre-ville. Dis-moi vite si tu es libre ! Bises, Camille",
    part1Title: "Part 1: Planifier ensemble — Un pique-nique au parc",
    part1Scenario: "Toi et ton partenaire voulez organiser un pique-nique dimanche au parc. Préparez le plan ensemble.",
    discussionPoints: ["À quelle heure et où rendez-vous ?", "Qu'est-ce que chacun apporte ?", "Qui invite-t-on ?", "Que fait-on s'il pleut ?"],
    part2Title: "Part 2: Présenter un sujet — Mon loisir préféré",
    part2Topic: "Mon loisir préféré",
    slidesOrPrompts: ["Quel est ton loisir préféré ?", "Pourquoi l'aimes-tu ?", "Quand le pratiques-tu ?", "Aimerais-tu essayer une nouvelle activité ?"],
    usefulPhrases: ["Bonne idée !", "Qu'est-ce que tu en penses ?", "Je peux apporter ...", "On se retrouve où ?", "À mon avis ...", "Je suis d'accord avec toi."],
  },
  A2: {
    passageTitle: "Un week-end à Lyon",
    passageText:
      "Le week-end dernier, Thomas a pris le train pour aller à Lyon chez son ami Karim. Il est parti samedi matin à huit heures et le voyage a duré deux heures. D'abord, ils ont visité la vieille ville à pied. Thomas a beaucoup aimé les petites rues et les maisons colorées. Ensuite, ils ont déjeuné dans un bouchon, un petit restaurant typique. Thomas a goûté une salade lyonnaise et un gâteau au chocolat. L'après-midi, ils sont montés à Fourvière pour admirer la vue sur la ville. Le soir, il y avait un concert sur la place et ils ont dansé jusqu'à minuit. Le dimanche, il a plu, alors ils sont restés chez Karim pour regarder un match. Thomas est rentré content mais fatigué.",
    readingQuestions: [
      ["Comment Thomas est-il allé à Lyon ?", ["en voiture", "en train", "en avion", "en bus"], 1, "Le texte dit : « Thomas a pris le train »."],
      ["Qu'ont-ils fait samedi après-midi ?", ["Ils sont montés à Fourvière.", "Ils ont regardé un match.", "Ils ont travaillé.", "Ils ont fait les courses."], 0, "L'après-midi, ils sont montés à Fourvière."],
      ["Qu'est-ce que Thomas a mangé au restaurant ?", ["une pizza", "un steak frites", "une salade lyonnaise et un gâteau au chocolat", "une soupe"], 2, "Il a goûté une salade lyonnaise et un gâteau au chocolat."],
      ["Pourquoi sont-ils restés chez Karim dimanche ?", ["Il y avait un concert.", "Il pleuvait.", "Le train était annulé.", "Karim était malade."], 1, "Le dimanche, il a plu, alors ils sont restés chez Karim."],
    ],
    gapTitle: "Le voyage de Thomas",
    gapText:
      "Samedi matin, Thomas est [1] à Lyon en train. Avec Karim, il [2] visité la vieille ville. Le midi, ils [3] dans un petit restaurant. L'après-midi, ils [4] montés à Fourvière. Le soir, ils ont dansé [5] minuit.",
    blanks: [
      [["parti", "allé", "arrivé"], 0, "partir forme son passé composé avec être : il est parti."],
      [["a", "est", "avait"], 0, "visiter forme son passé composé avec avoir : il a visité."],
      [["ont déjeuné", "sont déjeunés", "a déjeuné"], 0, "Avec ils, le passé composé est ont déjeuné."],
      [["sont", "ont", "étaient"], 0, "monter est un verbe de mouvement : ils sont montés."],
      [["jusqu'à", "depuis", "pendant"], 0, "jusqu'à minuit indique la fin de l'action."],
    ],
    audioTitle: "Message sur un répondeur",
    transcript:
      "Bonjour Julie, c'est Marc. Je t'appelle au sujet du concert de samedi. Finalement, il commence à vingt heures et non à dix-neuf heures. Je te propose de nous retrouver devant la gare à dix-neuf heures trente. N'oublie pas ton billet, il est sur la table de la cuisine. Si tu ne peux pas venir, rappelle-moi avant midi. À samedi !",
    listeningQuestions: [
      ["Pourquoi Marc appelle-t-il Julie ?", ["pour annuler le concert", "pour changer l'heure du rendez-vous", "pour demander un billet", "pour dire qu'il est malade"], 1, "Le concert commence à vingt heures et non à dix-neuf heures. Le rendez-vous change aussi."],
      ["À quelle heure commence le concert ?", ["19 h", "19 h 30", "20 h", "21 h"], 2, "Marc dit : « il commence à vingt heures »."],
      ["Où se retrouvent-ils ?", ["devant la gare", "au cinéma", "à la maison", "au restaurant"], 0, "Marc propose de se retrouver devant la gare."],
      ["Où est le billet de Julie ?", ["dans son sac", "sur la table de la cuisine", "à la gare", "chez Marc"], 1, "Le billet est sur la table de la cuisine."],
    ],
    writingTitle: "E-mail à un ami — Fête d'anniversaire",
    writingScenario: "Samedi prochain, c'est l'anniversaire de ta sœur. Tu organises une fête surprise. Écris un e-mail à ton ami Hugo pour l'inviter et lui donner les détails (60–80 mots).",
    bulletPoints: ["Explique pourquoi tu écris.", "Donne la date, l'heure et le lieu.", "Dis ce qu'il doit apporter.", "Demande-lui de garder le secret."],
    minWords: 60,
    maxWords: 80,
    sampleModelAnswer:
      "Salut Hugo, je t'écris parce que je prépare une fête surprise pour l'anniversaire de ma sœur. C'est samedi prochain à partir de dix-neuf heures chez mes parents, au 12 rue Victor-Hugo. Est-ce que tu peux venir ? Si oui, apporte une boisson et un petit dessert. Surtout, ne lui dis rien avant samedi ! Réponds-moi vite. À bientôt, Camille",
    part1Title: "Part 1: Planifier ensemble — Fête d'anniversaire pour un ami",
    part1Scenario: "Ton ami Paul fête son anniversaire samedi. Prépare avec ton partenaire une fête surprise.",
    discussionPoints: ["Où et quand on fait la fête ?", "Qui inviter ?", "Qu'est-ce qu'on mange et boit ?", "Quel cadeau acheter ?"],
    part2Title: "Part 2: Présenter un sujet — Les réseaux sociaux",
    part2Topic: "Les réseaux sociaux",
    slidesOrPrompts: ["Quels réseaux utilises-tu ?", "Quels sont les avantages ?", "Quels problèmes existent ?", "Quelle est ton opinion ?"],
    usefulPhrases: ["Qu'est-ce que tu en penses ?", "Je propose que ...", "C'est une bonne idée.", "D'un côté ... de l'autre ...", "À mon avis ...", "Pour résumer ..."],
  },
  B1: {
    passageTitle: "Le vélo en ville",
    passageText:
      "Depuis quelques années, le vélo est devenu le moyen de transport préféré de nombreux habitants de Nantes. La ville a construit plus de cent kilomètres de pistes cyclables et a installé des dizaines de stations de vélos en libre-service. Selon une enquête récente, un habitant sur cinq utilise désormais son vélo pour aller au travail. Les raisons sont simples : le vélo est rapide dans les embouteillages, il ne coûte presque rien et il est bon pour la santé. Les commerçants du centre-ville apprécient aussi les cyclistes, car ils s'arrêtent plus facilement que les automobilistes. Pourtant, tout le monde n'est pas satisfait. Certains piétons se plaignent des cyclistes qui roulent trop vite sur les trottoirs, et les automobilistes trouvent qu'il est difficile de se garer près des nouvelles pistes. La mairie a donc lancé une campagne de sensibilisation pour rappeler que chaque usager doit respecter les autres. Des ateliers gratuits sont aussi proposés pour apprendre à réparer son vélo. L'objectif est clair : doubler la part du vélo d'ici cinq ans.",
    readingQuestions: [
      ["Combien d'habitants utilisent le vélo pour aller au travail ?", ["un sur dix", "un sur cinq", "un sur trois", "la moitié"], 1, "Selon l'enquête, un habitant sur cinq utilise son vélo pour aller au travail."],
      ["Pourquoi les commerçants apprécient-ils les cyclistes ?", ["Ils dépensent plus d'argent.", "Ils s'arrêtent plus facilement.", "Ils sont plus polis.", "Ils travaillent au centre-ville."], 1, "Les commerçants apprécient les cyclistes car ils s'arrêtent plus facilement."],
      ["De quoi se plaignent certains piétons ?", ["des pistes trop nombreuses", "des vélos qui roulent vite sur les trottoirs", "du prix des vélos", "des embouteillages"], 1, "Certains piétons se plaignent des cyclistes qui roulent trop vite sur les trottoirs."],
      ["Quel est l'objectif de la mairie ?", ["interdire les voitures en ville", "doubler la part du vélo en cinq ans", "construire un nouveau stade", "vendre des vélos"], 1, "L'objectif est clair : doubler la part du vélo d'ici cinq ans."],
    ],
    gapTitle: "Nantes à vélo",
    gapText:
      "À Nantes, le vélo [1] devenu très populaire. La ville a construit plus de cent kilomètres de pistes cyclables [2] permettre aux habitants de se déplacer facilement. Pourtant, certains piétons se plaignent [3] cyclistes trop rapides. La mairie a donc [4] une campagne de sensibilisation. L'objectif est [5] doubler la part du vélo d'ici cinq ans.",
    blanks: [
      [["est", "a", "était"], 0, "devenir forme son passé composé avec être : est devenu."],
      [["pour", "afin", "dans"], 0, "pour + infinitif exprime le but."],
      [["des", "de", "aux"], 0, "se plaindre de quelque chose : se plaindre des cyclistes."],
      [["lancé", "lance", "lancer"], 0, "Après a, on utilise le participe passé : lancé."],
      [["de", "à", "pour"], 0, "L'objectif est de + infinitif."],
    ],
    audioTitle: "Interview à la radio",
    transcript:
      "Journaliste : Madame Lefèvre, vous êtes adjointe au maire de Nantes. Pourquoi la ville investit-elle autant dans le vélo ? — Mme Lefèvre : Parce que nous voulons réduire les embouteillages et améliorer la qualité de l'air. Chaque trajet à vélo remplace souvent un petit trajet en voiture. — Journaliste : Les habitants sont-ils satisfaits ? — Mme Lefèvre : La majorité oui, mais nous devons encore sécuriser certains carrefours. — Journaliste : Et quel est votre prochain projet ? — Mme Lefèvre : Nous allons ouvrir trois ateliers de réparation gratuits avant la fin de l'année. — Journaliste : Merci beaucoup.",
    listeningQuestions: [
      ["Pourquoi la ville investit-elle dans le vélo ?", ["pour réduire les embouteillages et améliorer l'air", "pour gagner de l'argent", "pour attirer les touristes", "pour interdire les voitures"], 0, "Mme Lefèvre dit : « nous voulons réduire les embouteillages et améliorer la qualité de l'air »."],
      ["Que veut dire Mme Lefèvre à propos des habitants ?", ["Tous sont mécontents.", "La majorité est satisfaite, mais certains carrefours restent dangereux.", "Personne ne fait de vélo.", "Ils veulent plus de voitures."], 1, "La majorité est satisfaite, mais il faut sécuriser certains carrefours."],
      ["Quel est le prochain projet de la ville ?", ["ouvrir trois ateliers de réparation gratuits", "construire un parking", "augmenter le prix des vélos", "fermer le centre-ville"], 0, "Le prochain projet est d'ouvrir trois ateliers de réparation gratuits."],
      ["Quel est le problème restant selon Mme Lefèvre ?", ["le manque de vélos", "la sécurité de certains carrefours", "le prix des pistes", "le bruit"], 1, "Elle dit : « nous devons encore sécuriser certains carrefours »."],
    ],
    writingTitle: "Commentaire sur un forum — Le télétravail",
    writingScenario: "Tu lis un article sur le télétravail dans un forum. Écris un commentaire (80–100 mots) en suivant les points.",
    bulletPoints: ["Présente un avantage du télétravail.", "Présente un inconvénient.", "Raconte ton expérience personnelle.", "Demande l'avis des autres lecteurs."],
    minWords: 80,
    maxWords: 100,
    sampleModelAnswer:
      "Personnellement, je travaille à la maison deux jours par semaine depuis un an. Le grand avantage, c'est que je perds moins de temps dans les transports et que je peux me concentrer sur les tâches difficiles. En revanche, je trouve parfois difficile de séparer la vie professionnelle de la vie privée, car je continue à répondre aux messages le soir. Pour éviter cela, j'ai décidé de ranger mon ordinateur à dix-huit heures. Et vous, comment faites-vous pour garder l'équilibre ? J'aimerais beaucoup lire vos conseils.",
    part1Title: "Part 1: Planifier ensemble — Voyage scolaire à Paris",
    part1Scenario: "Toi et ton partenaire organisez un voyage de deux jours à Paris pour votre classe. Préparez le programme.",
    discussionPoints: ["Comment voyage-t-on et où dort-on ?", "Quels sites veut-on visiter ?", "Quel est notre budget ?", "Qu'est-ce qu'on fait le soir ?"],
    part2Title: "Part 2: Présenter un sujet — Le télétravail",
    part2Topic: "Le télétravail",
    slidesOrPrompts: ["Quelle est ton expérience du télétravail ?", "Quels en sont les avantages ?", "Quels sont les inconvénients ?", "Comment le travail va-t-il évoluer selon toi ?"],
    usefulPhrases: ["Je proposerais plutôt ...", "Qu'en penses-tu ?", "Un autre avantage, c'est que ...", "En revanche, il ne faut pas oublier que ...", "À mon avis ...", "En résumé, on pourrait dire que ..."],
  },
  B2: {
    passageTitle: "Le retour des trains de nuit",
    passageText:
      "Pendant longtemps, les trains de nuit européens ont été considérés comme un moyen de transport dépassé. Voyager entre Paris et Nice signifiait presque toujours prendre l'avion. Depuis quelques années, pourtant, le wagon-lit connaît un vrai renouveau. Plusieurs compagnies ferroviaires ont annoncé de nouvelles liaisons et la demande augmente plus vite que prévu. Les experts expliquent ce phénomène par une prise de conscience écologique et par la lassitude des voyageurs face aux longues attentes dans les aéroports. Un train de nuit émet beaucoup moins de dioxyde de carbone par passager qu'un vol intérieur. De plus, il permet d'économiser une nuit d'hôtel puisque les passagers dorment pendant le trajet. Le service reste néanmoins limité : les billets sont souvent épuisés rapidement et toutes les lignes ne sont pas rentables. Certains critiques rappellent que le prix des cabines privées dépasse désormais celui de nombreux billets d'avion. Les partisans répondent qu'un réseau bien développé profite aussi au tourisme dans les villes moyennes. L'avenir dépendra de la volonté des États d'investir dans les voies ferroviaires et les liaisons transfrontalières. Une chose est sûre : l'idée de s'endormir dans une cabine et de se réveiller dans une autre capitale séduit à nouveau.",
    readingQuestions: [
      ["Pourquoi les trains de nuit étaient-ils délaissés ?", ["Ils étaient jugés dépassés.", "Ils étaient trop chers.", "Ils n'avaient pas de cabines.", "Ils étaient trop lents."], 0, "Le texte dit : « les trains de nuit européens ont été considérés comme un moyen de transport dépassé »."],
      ["Quelle cause du renouveau les experts citent-ils ?", ["la baisse des prix des hôtels", "la prise de conscience écologique", "la fermeture des aéroports", "la hausse des salaires"], 1, "Les experts citent une prise de conscience écologique."],
      ["Quel problème le texte mentionne-t-il ?", ["Les trains sont toujours vides.", "Les billets sont souvent épuisés rapidement.", "Il y a trop de lignes.", "Les passagers ne peuvent pas dormir."], 1, "Le texte dit : « les billets sont souvent épuisés rapidement »."],
      ["De quoi dépend l'avenir du réseau ?", ["des investissements des États dans les voies", "du nombre de compagnies aériennes", "du prix des hôtels", "du tourisme à Paris"], 0, "L'avenir dépendra de la volonté des États d'investir dans les voies ferroviaires."],
    ],
    gapTitle: "Voyager de nuit",
    gapText:
      "Les trains de nuit [1] longtemps considérés comme dépassés. Aujourd'hui, la demande [2] plus vite que prévu. Un train de nuit émet moins de CO2 [3] un vol intérieur. Pourtant, les billets sont souvent [4] rapidement. L'avenir [5] de la volonté des États d'investir dans les voies ferroviaires.",
    blanks: [
      [["ont été", "étaient", "sont"], 0, "Passé composé passif avec ils : ont été considérés."],
      [["augmente", "augmenter", "augmentait"], 0, "La demande augmente est le présent correct."],
      [["que", "comme", "qu'"], 0, "Après moins de, on utilise que dans la comparaison."],
      [["épuisés", "épuisées", "épuisant"], 0, "Les billets est masculin pluriel : épuisés."],
      [["dépend", "dépendra", "dépendait"], 0, "L'avenir dépend de la volonté est une vérité générale au présent."],
    ],
    audioTitle: "Conversation au bureau",
    transcript:
      "M. Klein : Bonjour Mme Novak. J'ai entendu dire que nous allions changer la politique de déplacement. — Mme Novak : En effet. La direction souhaite que, pour les trajets de moins de six cents kilomètres, nous prenions davantage le train. — M. Klein : Cela me semble raisonnable, mais certains rendez-vous ont lieu très tôt le matin. — Mme Novak : C'est pourquoi nous pourrons continuer à prendre l'avion si le rendez-vous commence avant neuf heures. Il faudra simplement indiquer le motif dans la note de frais. — M. Klein : Et pour les hôtels ? — Mme Novak : Les tarifs ne changent pas, mais nous réserverons désormais uniquement des hôtels centraux afin de limiter les déplacements. — M. Klein : Très bien, je préviens l'équipe cet après-midi.",
    listeningQuestions: [
      ["Que souhaite la direction ?", ["interdire tous les vols", "prendre davantage le train pour les trajets de moins de 600 km", "augmenter le budget hôtel", "supprimer les rendez-vous matinaux"], 1, "La direction souhaite prendre davantage le train pour les trajets de moins de six cents kilomètres."],
      ["Quand peut-on encore prendre l'avion ?", ["si le rendez-vous commence avant 9 heures", "si le train est en retard", "si le client paie", "si l'hôtel est central"], 0, "L'avion reste possible si le rendez-vous commence avant neuf heures."],
      ["Que faudra-t-il indiquer dans la note de frais ?", ["l'adresse de l'hôtel", "le nom des collègues", "le motif du déplacement en avion", "la durée du rendez-vous"], 2, "Il faudra indiquer le motif dans la note de frais."],
      ["Pourquoi réserver uniquement des hôtels centraux ?", ["parce qu'ils sont moins chers", "pour limiter les déplacements", "parce que l'équipe le demande", "parce que la gare est à côté"], 1, "Les hôtels centraux permettent de limiter les déplacements."],
    ],
    writingTitle: "Lettre formelle à la mairie",
    writingScenario: "Dans ton quartier, le dernier bus de nuit passe désormais dès 22 heures. Tu trouves cela problématique. Écris une lettre formelle à la mairie (120–150 mots).",
    bulletPoints: ["Explique le motif de ta lettre.", "Décris les problèmes causés par ce nouvel horaire.", "Propose une amélioration concrète.", "Demande une réponse."],
    minWords: 120,
    maxWords: 150,
    sampleModelAnswer:
      "Madame, Monsieur, Je vous écris car depuis la modification des horaires, le dernier bus de nuit de mon quartier passe désormais à 22 heures. Je travaille à l'hôpital et je rentre souvent après 23 heures. Depuis ce changement, je suis obligée de prendre un taxi, ce qui représente une dépense importante chaque semaine. De plus, les personnes âgées et les étudiants qui suivent des cours du soir ne peuvent plus rentrer chez elles en sécurité. Je propose donc que la ligne 42 circule jusqu'à minuit au moins le vendredi et le samedi. Un service de taxi partagé pourrait également être mis en place. Je vous prie de bien vouloir examiner ces suggestions et de me tenir informée de votre décision. Veuillez agréer, Madame, Monsieur, l'expression de mes salutations distinguées. Camille Martin",
    part1Title: "Part 1: Planifier ensemble — Sortie d'entreprise",
    part1Scenario: "Toi et ton partenaire organisez une sortie pour votre équipe. La direction accorde un budget de 50 euros par personne.",
    discussionPoints: ["Où allons-nous ?", "Comment et quand voyageons-nous ?", "Que mangeons-nous ensemble ?", "Quelle activité faisons-nous l'après-midi ?"],
    part2Title: "Part 2: Présenter un sujet — L'intelligence artificielle au travail",
    part2Topic: "L'intelligence artificielle au travail",
    slidesOrPrompts: ["Où rencontres-tu l'intelligence artificielle dans la vie quotidienne ?", "Quelles opportunités offrent ces outils ?", "Quels risques vois-tu ?", "Comment le monde du travail va-t-il changer selon toi ?"],
    usefulPhrases: ["Je voudrais d'abord souligner que ...", "D'une part ... d'autre part ...", "Le principal avantage réside dans le fait que ...", "En revanche, je m'inquiète de ...", "En conclusion, je dirais que ...", "Qu'en pensez-vous ?"],
  },
};

/* ------------------------------- SPANISH ------------------------------- */

const ES: Record<MockExamLevel, RawPaper> = {
  A1: {
    passageTitle: "Mi día",
    passageText:
      "Me llamo Lucía y vivo en Sevilla. Soy estudiante y también trabajo en una panadería. Por la mañana voy a la universidad en autobús. Las clases empiezan a las nueve y terminan a las dos. Después como en casa con mi familia. Por la tarde trabajo en la panadería hasta las ocho. Me gusta mucho hablar con los clientes. Los sábados voy al mercado con mi madre y compramos fruta y verduras. Luego comemos en un bar cerca de la plaza. Los domingos descanso, leo una novela o paseo por el parque. Soy feliz en Sevilla.",
    readingQuestions: [
      ["¿Dónde vive Lucía?", ["en Madrid", "en Sevilla", "en Valencia", "en Málaga"], 1, "El texto dice: «vivo en Sevilla»."],
      ["¿Cómo va a la universidad?", ["en autobús", "en bicicleta", "a pie", "en coche"], 0, "Por la mañana va a la universidad en autobús."],
      ["¿Dónde trabaja por la tarde?", ["en un bar", "en una librería", "en una panadería", "en la universidad"], 2, "Por la tarde trabaja en una panadería."],
      ["¿Qué hace los domingos?", ["Trabaja en la panadería.", "Va al mercado.", "Descansa, lee o pasea.", "Estudia en la universidad."], 2, "Los domingos descansa, lee una novela o pasea por el parque."],
    ],
    gapTitle: "El sábado de Lucía",
    gapText:
      "Los sábados Lucía va [1] mercado con su madre. Ellas [2] fruta y verduras. Después comen [3] un bar cerca de la plaza. Los domingos Lucía [4] en casa y [5] una novela.",
    blanks: [
      [["al", "a", "del"], 0, "al mercado es la contracción de a + el."],
      [["compran", "compra", "compramos"], 0, "El sujeto es ellas. La forma es compran."],
      [["en", "a", "de"], 0, "Para un lugar decimos en un bar."],
      [["descansa", "descansar", "descanso"], 0, "Lucía descansa es la forma correcta en presente."],
      [["lee", "leer", "leo"], 0, "Con Lucía, el presente de leer es lee."],
    ],
    audioTitle: "En la cafetería",
    transcript:
      "Buenos días, ¿qué desea? — Hola, quiero un café con leche y un bocadillo de jamón, por favor. — ¿Algo más? — Sí, un zumo de naranja. ¿Cuánto es? — Son seis euros con cincuenta. — Aquí tiene diez euros. — Gracias, aquí está el cambio. ¡Que aproveche! — Gracias, hasta luego.",
    listeningQuestions: [
      ["¿Dónde ocurre la conversación?", ["en una cafetería", "en el mercado", "en la estación", "en la panadería"], 0, "El título y el diálogo indican una cafetería."],
      ["¿Qué pide el cliente para beber?", ["un café solo", "un café con leche y un zumo de naranja", "solo un zumo", "una botella de agua"], 1, "El cliente pide un café con leche y un zumo de naranja."],
      ["¿Cuánto cuesta?", ["5,50 euros", "6,00 euros", "6,50 euros", "10 euros"], 2, "El camarero dice: «Son seis euros con cincuenta»."],
      ["¿Con cuánto paga el cliente?", ["con cinco euros", "con diez euros", "con veinte euros", "con tarjeta"], 1, "El cliente dice: «Aquí tiene diez euros»."],
    ],
    writingTitle: "Correo a una amiga",
    writingScenario: "El sábado vas al cine con unos amigos. Escribe un correo a tu amiga Ana para invitarla (40–60 palabras).",
    bulletPoints: ["Saluda y pregunta cómo está.", "Invítala al cine el sábado.", "Di la hora y el nombre de la película.", "Pregúntale si está libre."],
    minWords: 40,
    maxWords: 60,
    sampleModelAnswer:
      "Hola Ana, ¿cómo estás? El sábado voy al cine con Pablo y Marta para ver una película española nueva. ¿Quieres venir con nosotros? La sesión empieza a las ocho en el cine del centro. Dime pronto si estás libre. Un beso, Lucía",
    part1Title: "Part 1: Planificar juntos — Un pícnic en el parque",
    part1Scenario: "Tú y tu compañero queréis organizar un pícnic el domingo en el parque. Preparad el plan juntos.",
    discussionPoints: ["¿A qué hora y dónde quedamos?", "¿Qué trae cada uno?", "¿A quién invitamos?", "¿Qué hacemos si llueve?"],
    part2Title: "Part 2: Presentar un tema — Mi afición favorita",
    part2Topic: "Mi afición favorita",
    slidesOrPrompts: ["¿Cuál es tu afición favorita?", "¿Por qué te gusta?", "¿Cuándo la practicas?", "¿Te gustaría probar una actividad nueva?"],
    usefulPhrases: ["¡Buena idea!", "¿Qué te parece?", "Yo puedo traer ...", "¿Quedamos a las ...?", "En mi opinión ...", "Estoy de acuerdo contigo."],
  },
  A2: {
    passageTitle: "Un fin de semana en Valencia",
    passageText:
      "El fin de semana pasado, Carlos viajó a Valencia en tren para visitar a su amigo Javier. Salió el viernes por la tarde y el viaje duró casi tres horas. El sábado por la mañana visitaron la Ciudad de las Artes y las Ciencias. A Carlos le gustaron mucho los edificios modernos y las piscinas. Después comieron una paella en un restaurante cerca de la playa. Por la tarde caminaron por el casco antiguo y compraron naranjas en el mercado central. Por la noche vieron un partido de fútbol en un bar del barrio. El domingo hizo mucho sol, así que fueron a la playa y nadaron un rato. Carlos volvió a casa contento pero cansado.",
    readingQuestions: [
      ["¿Cómo viajó Carlos a Valencia?", ["en coche", "en avión", "en tren", "en autobús"], 2, "El texto dice: «Carlos viajó a Valencia en tren»."],
      ["¿Qué visitaron el sábado por la mañana?", ["la Ciudad de las Artes y las Ciencias", "el mercado central", "la playa", "un estadio de fútbol"], 0, "El sábado por la mañana visitaron la Ciudad de las Artes y las Ciencias."],
      ["¿Qué comieron cerca de la playa?", ["un bocadillo", "una paella", "una tortilla", "pescado frito"], 1, "Comieron una paella en un restaurante cerca de la playa."],
      ["¿Por qué fueron a la playa el domingo?", ["porque hacía mucho sol", "porque llovía", "porque Javier quería nadar", "porque no había tren"], 0, "El domingo hizo mucho sol, así que fueron a la playa."],
    ],
    gapTitle: "El viaje de Carlos",
    gapText:
      "Carlos viajó a Valencia [1] tren. El sábado [2] la Ciudad de las Artes y las Ciencias. Después [3] una paella cerca de la playa. El domingo hizo sol, [4] que fueron a la playa. Carlos volvió [5] pero cansado.",
    blanks: [
      [["en", "a", "con"], 0, "Para el medio de transporte usamos en: en tren."],
      [["visitaron", "visitó", "visitamos"], 0, "El sujeto es Carlos y Javier (ellos). La forma es visitaron."],
      [["comieron", "comió", "comimos"], 0, "El sujeto es ellos. La forma es comieron."],
      [["así", "como", "pero"], 0, "así que significa por eso."],
      [["contento", "contentos", "contenta"], 0, "Carlos es masculino singular: contento."],
    ],
    audioTitle: "Mensaje en el contestador",
    transcript:
      "Hola, Julia, soy Miguel. Te llamo por el concierto del sábado. Al final empieza a las ocho y no a las siete. ¿Quedamos delante de la estación a las siete y media? No olvides tu entrada, está en la cocina. Si no puedes venir, llámame antes de las doce. ¡Hasta el sábado!",
    listeningQuestions: [
      ["¿Por qué llama Miguel a Julia?", ["para cancelar el concierto", "para cambiar la hora", "para pedir una entrada", "porque está enfermo"], 1, "El concierto empieza a las ocho y no a las siete. La hora cambia."],
      ["¿A qué hora empieza el concierto?", ["a las 19:00", "a las 19:30", "a las 20:00", "a las 21:00"], 2, "Miguel dice: «empieza a las ocho»."],
      ["¿Dónde quedan?", ["delante de la estación", "en el cine", "en casa", "en un restaurante"], 0, "Miguel propone quedar delante de la estación."],
      ["¿Dónde está la entrada de Julia?", ["en su bolso", "en la cocina", "en la estación", "en casa de Miguel"], 1, "La entrada está en la cocina."],
    ],
    writingTitle: "Correo a un amigo — Fiesta de cumpleaños",
    writingScenario: "El sábado que viene es el cumpleaños de tu hermana. Vas a organizar una fiesta sorpresa. Escribe un correo a tu amigo Hugo para invitarlo (60–80 palabras).",
    bulletPoints: ["Explica por qué escribes.", "Da la fecha, la hora y el lugar.", "Di qué tiene que traer.", "Pídele que guarde el secreto."],
    minWords: 60,
    maxWords: 80,
    sampleModelAnswer:
      "Hola Hugo: Te escribo porque estoy preparando una fiesta sorpresa para el cumpleaños de mi hermana. Es el sábado que viene a partir de las ocho, en casa de mis padres, en la calle Mayor 12. ¿Puedes venir? Si vienes, trae una bebida y un postre pequeño. Sobre todo, no le digas nada antes del sábado. Contéstame pronto. Hasta pronto, Lucía",
    part1Title: "Part 1: Planificar juntos — Fiesta de cumpleaños para un amigo",
    part1Scenario: "Tu amigo Pablo cumple años el sábado. Prepara con tu compañero una fiesta sorpresa.",
    discussionPoints: ["¿Dónde y cuándo celebramos?", "¿A quién invitamos?", "¿Qué comemos y bebemos?", "¿Qué regalo compramos?"],
    part2Title: "Part 2: Presentar un tema — Las redes sociales",
    part2Topic: "Las redes sociales",
    slidesOrPrompts: ["¿Qué redes sociales usas?", "¿Cuáles son las ventajas?", "¿Qué problemas existen?", "¿Cuál es tu opinión?"],
    usefulPhrases: ["¿Qué te parece?", "Propongo que ...", "Es una buena idea.", "Por un lado ... por otro lado ...", "En mi opinión ...", "En resumen ..."],
  },
  B1: {
    passageTitle: "La bicicleta en la ciudad",
    passageText:
      "En los últimos años, la bicicleta se ha convertido en el medio de transporte preferido de muchos vecinos de Valencia. El ayuntamiento ha construido más de ciento cincuenta kilómetros de carril bici y ha instalado decenas de estaciones de alquiler. Según una encuesta reciente, uno de cada cinco habitantes usa ya la bicicleta para ir al trabajo. Las razones son sencillas: la bicicleta es rápida en los atascos, cuesta muy poco y es buena para la salud. Los comerciantes del centro también aprecian a los ciclistas, porque se detienen con más facilidad que los conductores. Sin embargo, no todo el mundo está contento. Algunos peatones se quejan de los ciclistas que van demasiado rápido por las aceras, y los conductores opinan que es difícil aparcar cerca de los nuevos carriles. Por eso, el ayuntamiento ha puesto en marcha una campaña para recordar que cada usuario debe respetar a los demás. También ofrece talleres gratuitos para aprender a reparar la bicicleta. El objetivo es claro: duplicar el uso de la bicicleta en los próximos cinco años.",
    readingQuestions: [
      ["¿Cuántos habitantes usan la bicicleta para ir al trabajo?", ["uno de cada diez", "uno de cada cinco", "uno de cada tres", "la mitad"], 1, "Según la encuesta, uno de cada cinco habitantes usa ya la bicicleta para ir al trabajo."],
      ["¿Por qué aprecian los comerciantes a los ciclistas?", ["Porque se detienen con más facilidad.", "Porque gastan más dinero.", "Porque son más educados.", "Porque trabajan en el centro."], 0, "Los comerciantes aprecian a los ciclistas porque se detienen con más facilidad."],
      ["¿De qué se quejan algunos peatones?", ["de los carriles bici", "de los ciclistas que van rápido por las aceras", "del precio de las bicicletas", "de los atascos"], 1, "Algunos peatones se quejan de los ciclistas que van demasiado rápido por las aceras."],
      ["¿Cuál es el objetivo del ayuntamiento?", ["prohibir los coches en el centro", "duplicar el uso de la bicicleta en cinco años", "construir un polideportivo", "vender bicicletas"], 1, "El objetivo es duplicar el uso de la bicicleta en los próximos cinco años."],
    ],
    gapTitle: "Valencia en bicicleta",
    gapText:
      "En Valencia, la bicicleta [1] convertido en un medio de transporte muy popular. El ayuntamiento ha construido más de ciento cincuenta kilómetros de carril bici [2] facilitar los desplazamientos. Sin embargo, algunos peatones se quejan [3] los ciclistas que van demasiado rápido. Por eso, el ayuntamiento ha [4] una campaña de concienciación. El objetivo es [5] el uso de la bicicleta en los próximos cinco años.",
    blanks: [
      [["se ha", "ha", "se"], 0, "El verbo convertirse es pronominal: se ha convertido."],
      [["para", "por", "de"], 0, "para + infinitivo expresa finalidad."],
      [["de", "por", "a"], 0, "quejarse de algo: se quejan de los ciclistas."],
      [["puesto en marcha", "puesto", "marchado"], 0, "La expresión es poner en marcha: ha puesto en marcha."],
      [["duplicar", "duplica", "duplicado"], 0, "Después de es + infinitivo: es duplicar."],
    ],
    audioTitle: "Entrevista en la radio",
    transcript:
      "Periodista: Señora Ferrer, usted es concejala de movilidad de Valencia. ¿Por qué invierte la ciudad tanto en la bicicleta? — Sra. Ferrer: Porque queremos reducir los atascos y mejorar la calidad del aire. Muchos trayectos cortos se pueden hacer en bici. — Periodista: ¿Están satisfechos los vecinos? — Sra. Ferrer: La mayoría sí, pero todavía tenemos que mejorar algunos cruces peligrosos. — Periodista: ¿Y cuál es su próximo proyecto? — Sra. Ferrer: Vamos a abrir tres talleres gratuitos de reparación antes de fin de año. — Periodista: Muchas gracias.",
    listeningQuestions: [
      ["¿Por qué invierte la ciudad en la bicicleta?", ["para reducir atascos y mejorar el aire", "para ganar dinero", "para atraer turistas", "para prohibir los coches"], 0, "La concejala dice: «queremos reducir los atascos y mejorar la calidad del aire»."],
      ["¿Qué dice la concejala sobre los vecinos?", ["Todos están descontentos.", "La mayoría está satisfecha, pero hay cruces peligrosos.", "Nadie usa la bicicleta.", "Quieren más coches."], 1, "La mayoría sí, pero todavía tenemos que mejorar algunos cruces peligrosos."],
      ["¿Cuál es el próximo proyecto?", ["abrir tres talleres gratuitos de reparación", "construir un aparcamiento", "subir el precio de las bicicletas", "cerrar el centro"], 0, "El próximo proyecto es abrir tres talleres gratuitos de reparación."],
      ["¿Qué problema queda según la concejala?", ["la falta de bicicletas", "la seguridad de algunos cruces", "el precio del carril bici", "el ruido"], 1, "Quedan algunos cruces peligrosos por mejorar."],
    ],
    writingTitle: "Comentario en un foro — El teletrabajo",
    writingScenario: "Lees un artículo sobre el teletrabajo en un foro. Escribe un comentario (80–100 palabras) siguiendo los puntos.",
    bulletPoints: ["Presenta una ventaja del teletrabajo.", "Presenta una desventaja.", "Cuenta tu experiencia personal.", "Pregunta la opinión de los demás lectores."],
    minWords: 80,
    maxWords: 100,
    sampleModelAnswer:
      "Personalmente, trabajo desde casa dos días por semana desde hace un año. La mayor ventaja es que pierdo menos tiempo en los atascos y puedo concentrarme en las tareas difíciles. Sin embargo, a veces me resulta difícil separar el trabajo de la vida privada, porque sigo respondiendo mensajes por la noche. Para evitarlo, he decidido apagar el ordenador a las seis. ¿Y vosotros? ¿Cómo hacéis para mantener el equilibrio? Me gustaría mucho leer vuestros consejos.",
    part1Title: "Part 1: Planificar juntos — Viaje de fin de curso a Madrid",
    part1Scenario: "Tú y tu compañero organizáis un viaje de dos días a Madrid para vuestra clase. Preparad el programa.",
    discussionPoints: ["¿Cómo viajamos y dónde dormimos?", "¿Qué lugares queremos visitar?", "¿Cuál es nuestro presupuesto?", "¿Qué hacemos por la noche?"],
    part2Title: "Part 2: Presentar un tema — El teletrabajo",
    part2Topic: "El teletrabajo",
    slidesOrPrompts: ["¿Cuál es tu experiencia con el teletrabajo?", "¿Qué ventajas tiene?", "¿Qué inconvenientes existen?", "¿Cómo crees que cambiará el trabajo en el futuro?"],
    usefulPhrases: ["Yo propondría más bien ...", "¿Qué te parece?", "Otra ventaja es que ...", "Sin embargo, no hay que olvidar que ...", "En mi opinión ...", "En resumen, se podría decir que ..."],
  },
  B2: {
    passageTitle: "El regreso de los trenes nocturnos",
    passageText:
      "Durante muchos años, los trenes nocturnos europeos fueron considerados un medio de transporte anticuado. Viajar entre Madrid y Barcelona solía significar tomar un avión. Sin embargo, en los últimos años el coche cama vive un verdadero renacimiento. Varias compañías ferroviarias han anunciado nuevas conexiones y la demanda crece más rápido de lo previsto. Los expertos explican este fenómeno por una mayor conciencia ecológica y por el cansancio de los viajeros ante las largas esperas en los aeropuertos. Un tren nocturno emite mucho menos dióxido de carbono por pasajero que un vuelo nacional. Además, permite ahorrar una noche de hotel, ya que los pasajeros duermen durante el trayecto. La oferta sigue siendo limitada: los billetes suelen agotarse rápido y no todas las rutas son rentables. Algunos críticos recuerdan que el precio de las cabinas privadas supera ya el de muchos billetes de avión. Sus defensores responden que una red bien desarrollada también beneficia al turismo en ciudades medianas. El futuro dependerá de la voluntad de los Estados de invertir en vías ferroviarias y conexiones transfronterizas. Una cosa es segura: la idea de dormirse en una cabina y despertar en otra capital vuelve a resultar atractiva.",
    readingQuestions: [
      ["¿Por qué se dejaron de usar los trenes nocturnos?", ["Se consideraban anticuados.", "Eran demasiado caros.", "No tenían cabinas.", "Eran demasiado lentos."], 0, "El texto dice: «fueron considerados un medio de transporte anticuado»."],
      ["¿Qué causa del renacimiento citan los expertos?", ["la bajada de los precios de los hoteles", "la mayor conciencia ecológica", "el cierre de los aeropuertos", "la subida de los salarios"], 1, "Los expertos citan una mayor conciencia ecológica."],
      ["¿Qué problema menciona el texto?", ["Los trenes siempre van vacíos.", "Los billetes suelen agotarse rápido.", "Hay demasiadas rutas.", "Los pasajeros no pueden dormir."], 1, "El texto dice: «los billetes suelen agotarse rápido»."],
      ["¿De qué depende el futuro de la red?", ["de la inversión de los Estados en las vías", "del número de aerolíneas", "del precio de los hoteles", "del turismo en Madrid"], 0, "El futuro dependerá de la voluntad de los Estados de invertir en vías ferroviarias."],
    ],
    gapTitle: "Viajar de noche",
    gapText:
      "Los trenes nocturnos [1] considerados anticuados durante muchos años. Hoy, la demanda [2] más rápido de lo previsto. Un tren nocturno emite menos CO2 [3] un vuelo nacional. Sin embargo, los billetes suelen [4] rápido. El futuro [5] de la voluntad de los Estados de invertir en las vías ferroviarias.",
    blanks: [
      [["fueron", "eran", "son"], 0, "Pasiva en pasado con sujeto plural: fueron considerados."],
      [["crece", "crecer", "crecía"], 0, "La demanda crece es la forma correcta en presente."],
      [["que", "como", "de"], 0, "Después de menos, usamos que en la comparación."],
      [["agotarse", "agotar", "agotado"], 0, "Después de soler, usamos el infinitivo: agotarse."],
      [["dependerá", "depende", "dependía"], 0, "El futuro dependerá de... expresa una condición futura."],
    ],
    audioTitle: "Conversación en la oficina",
    transcript:
      "Sr. Klein: Buenos días, Sra. Novak. He oído que vamos a cambiar la política de viajes. — Sra. Novak: Así es. La dirección quiere que, para los trayectos de menos de seiscientos kilómetros, utilicemos más el tren. — Sr. Klein: Me parece razonable, pero algunas reuniones son muy temprano. — Sra. Novak: Por eso podremos seguir tomando el avión si la reunión empieza antes de las nueve. Solo habrá que indicar el motivo en la hoja de gastos. — Sr. Klein: ¿Y con los hoteles? — Sra. Novak: Los precios no cambian, pero a partir de ahora reservaremos solo hoteles céntricos para reducir los desplazamientos. — Sr. Klein: Muy bien, informaré al equipo esta tarde.",
    listeningQuestions: [
      ["¿Qué quiere cambiar la dirección?", ["prohibir todos los vuelos", "usar más el tren en trayectos de menos de 600 km", "subir el presupuesto de hoteles", "eliminar las reuniones tempranas"], 1, "La dirección quiere usar más el tren para trayectos de menos de seiscientos kilómetros."],
      ["¿Cuándo se puede seguir tomando el avión?", ["si la reunión empieza antes de las 9", "si el tren llega tarde", "si el cliente paga", "si el hotel es céntrico"], 0, "Se podrá seguir tomando el avión si la reunión empieza antes de las nueve."],
      ["¿Qué habrá que indicar en la hoja de gastos?", ["la dirección del hotel", "el nombre de los compañeros", "el motivo del viaje en avión", "la duración de la reunión"], 2, "Habrá que indicar el motivo en la hoja de gastos."],
      ["¿Por qué reservar solo hoteles céntricos?", ["porque son más baratos", "para reducir los desplazamientos", "porque lo pide el equipo", "porque están junto a la estación"], 1, "Los hoteles céntricos sirven para reducir los desplazamientos."],
    ],
    writingTitle: "Carta formal al ayuntamiento",
    writingScenario: "En tu barrio, el último autobús nocturno pasa ahora a las 22 horas. Te parece un problema. Escribe una carta formal al ayuntamiento (120–150 palabras).",
    bulletPoints: ["Explica el motivo de tu carta.", "Describe los problemas que causa el nuevo horario.", "Propón una mejora concreta.", "Pide una respuesta."],
    minWords: 120,
    maxWords: 150,
    sampleModelAnswer:
      "Estimados señores: Les escribo porque, desde el cambio de horarios, el último autobús nocturno de mi barrio pasa a las 22 horas. Trabajo en el hospital y muchas veces vuelvo a casa después de las 23 horas. Desde la modificación, tengo que tomar un taxi, lo que supone un gasto importante cada semana. Además, las personas mayores y los estudiantes que asisten a clases nocturnas ya no pueden regresar a casa con seguridad. Por ello, propongo que la línea 42 circule hasta medianoche al menos los viernes y los sábados. También sería útil poner en marcha un servicio de taxi compartido. Les agradecería que estudiaran estas propuestas y me informaran de su decisión. Reciban un cordial saludo. Lucía Martín",
    part1Title: "Part 1: Planificar juntos — Salida de empresa",
    part1Scenario: "Tú y tu compañero organizáis una salida para vuestro equipo. La dirección da un presupuesto de 50 euros por persona.",
    discussionPoints: ["¿Adónde vamos?", "¿Cómo y cuándo viajamos?", "¿Qué comemos juntos?", "¿Qué actividad hacemos por la tarde?"],
    part2Title: "Part 2: Presentar un tema — La inteligencia artificial en el trabajo",
    part2Topic: "La inteligencia artificial en el trabajo",
    slidesOrPrompts: ["¿Dónde encuentras la inteligencia artificial en la vida diaria?", "¿Qué oportunidades ofrecen estas herramientas?", "¿Qué riesgos ves?", "¿Cómo crees que cambiará el mundo laboral?"],
    usefulPhrases: ["Me gustaría destacar en primer lugar que ...", "Por un lado ... por otro lado ...", "La principal ventaja radica en que ...", "Sin embargo, me preocupa que ...", "En conclusión, diría que ...", "¿Qué opinan ustedes?"],
  },
};

/* ------------------------------- ITALIAN A1 ------------------------------- */
const IT_A1: RawPaper = {
  passageTitle: "Una giornata a Roma",
  passageText:
    "Marco è uno studente a Roma. Ogni mattina esce di casa alle sette e trenta. Prende l'autobus numero 64 per andare all'università. A mezzogiorno pranza al bar con gli amici. Nel pomeriggio va in biblioteca a studiare. La sera cucina la pasta per la famiglia. Alla nove va a letto.",
  readingQuestions: [
    ["Dove studia Marco?", ["a Roma", "a Milano", "a Napoli", "a Firenze"], 0, "Il testo dice che Marco è studente a Roma."],
    ["Che ore sono quando Marco esce di casa?", ["sette e trenta", "otto", "sei e trenta", "le otto"], 0, "Marco esce alle sette e trenta."],
    ["Cosa fa Marco nel pomeriggio?", ["va in biblioteca a studiare", "va al cinema", "fa sport", "lavora"], 0, "Nel pomeriggio va in biblioteca a studiare."],
    ["Cosa cucina Marco la sera?", ["la pasta", "il riso", "il pesce", "la carne"], 0, "La sera cucina la pasta per la famiglia."],
  ],
  gapTitle: "Una giornata tipo",
  gapText:
    "Marco [1] alle sette e trenta. Prende l'autobus [2] numero 64. A mezzogiorno pranza [3] bar. Nel pomeriggio va [4] biblioteca. La sera cucina [5] pasta.",
  blanks: [
[["sveglia", "esce", "dorme"], 0, "Marco si sveglia e inizia la giornata."],
[["numero", "lettera", "nome"], 0, "Si usa il numero per l'autobus."],
[["al", "ai", "alla"], 0, "Si usa 'al' con maschile."],
[["al", "in", "a"], 0, "Si va in biblioteca."],
[["la", "le", "li"], 0, "Si cucina la pasta."],
  ],
  audioTitle: "Orario scolastico",
  transcript:
    "Insegnante: Classe, oggi studiamo la storia. Studenti: Va bene professore. Insegnante: Apriamo i libri a pagina venti. Studenti: Trovato! Insegnante: Leggete il primo paragrafo. Studente: Professore, non capisco questa parola. Insegnante: Significa felice. Studenti: Grazie professore.",
  listeningQuestions: [
    ["A che ora inizia la lezione?", ["otto", "otto e trenta", "nove", "nove e trenta"], 1, "L'insegnante dice sono le otto e trenta."],
    ["Che cosa fa lo studente?", ["studia", "mangia", "dorme", "gioca"], 0, "Lo studente studia."],
    ["Dove si trova la classe?", ["in scuola", "in casa", "in parco", "in ufficio"], 0, "In scuola."],
    ["Che ora è?", ["sono le otto", "sono le nove", "sono le sette", "sono le dieci"], 0, "Sono le otto."],
  ],
  writingTitle: "Email a un amico",
  writingScenario: "Il tuo amico Marco vuole sapere come hai trascorso la giornata. Scrivi un'email (40-60 parole).",
  bulletPoints: ["Saluta l'amico", "Descrivi la mattina", "Descrivi il pomeriggio", "Chiudi l'email"],
  minWords: 40,
  maxWords: 60,
  sampleModelAnswer:
    "Caro Marco, oggi sono stato all'università. La mattina ho studiato italiano. Il pomeriggio ho giocato a calcio. La sera ho guardato un film. Scrivimi presto! A presto, Luca",
  part1Title: "Part 1: Pianificare insieme — Una passeggiata in città",
  part1Scenario: "Tu e il tuo partner pianificate una passeggiata domenicale. Insieme organizzate il percorso.",
  discussionPoints: ["Quando incontrarsi", "Dove andare", "Cosa vedere", "Prendere il tè"],
  part2Title: "Part 2: Presentare un argomento — La mia città",
  part2Topic: "La mia città",
  slidesOrPrompts: ["Cosa ti piace della tua città?", "Quali sono i problemi?", "Cosa migliorerebbe?", "Qual è la tua opinione finale?"],
  usefulPhrases: ["Secondo me", "Penso che", "Concordo", "Non sono d'accordo"],
};

/* ------------------------------- ITALIAN A2 ------------------------------- */
const IT_A2: RawPaper = {
  passageTitle: "Un weekend a Firenze",
  passageText:
    "Sabato scorso Marco e Anna sono andati a Firenze in treno. Hanno visitato il Duomo e sono saliti sulla cupola. Domenica mattina hanno passeggiato nel centro storico e hanno visto il Ponte Vecchio. Nel pomeriggio hanno mangiato un gelato in piazza della Signoria. Sono tornati a casa la sera, stanchi ma felici.",
  readingQuestions: [
    ["Dove sono andati Marco e Anna domenica scorsa?", ["a Firenze", "a Venezia", "a Milano", "a Roma"], 0, "Il testo descrive un weekend a Firenze."],
    ["Cosa hanno visitato al mattino?", ["il Duomo e la cupola", "i musei", "il Palazzo Vecchio", "le mura"], 0, "Hanno visitato il Duomo e sono saliti sulla cupola."],
    ["Cosa hanno visto domenica mattina?", ["Ponte Vecchio", "il Duomo", "le mura", "i musei"], 1, "Hanno passeggiato nel centro storico e visto il Ponte Vecchio."],
    ["Dove hanno mangiato il gelato?", ["piazza della Signoria", "il Duomo", "il Ponte Vecchio", "via dei Mercanti"], 0, "Nel pomeriggio hanno mangiato un gelato in piazza della Signoria."],
  ],
  gapTitle: "Un weekend a Firenze",
  gapText:
    "Sabato Marco e Anna [1] a Firenze in treno. Hanno visitato il Duomo e [2] salito sulla cupola. Domenica [3] hanno passeggiato nel centro storico [4] il Ponte Vecchio. Nel pomeriggio [5] un gelato in piazza della Signoria.",
  blanks: [
[["andati", "andava", "andrò"], 0, "Passato prossimo: Marco e Anna sono andati."],
[["è", "è stato", "erano"], 0, "Si usa 'è stato' con il soggetto singolare."],
[["che", "qui", "quando"], 0, "Si usa 'quando' per il tempo."],
[["poi", "ma", "perché"], 0, "Si usa 'poi' per l'ordine degli eventi."],
[["bevendo", "mangiando", "guardando"], 0, "Si usa il gerundio dopo 'mangiare'."],
  ],
  audioTitle: "Viaggio in treno",
  transcript:
    "Bigliettaio: Buongiorno, biglietto per favore. Viaggiatore: Ecco il mio biglietto. Bigliettaio: Grazie, buon viaggio. Viaggiatore: A che ora parte il treno? Bigliettaio: Alle sette e trenta. Viaggiatore: Perfetto, grazie mille. Bigliettaio: Prego, buon viaggio.",
  listeningQuestions: [
    ["Chi compra il biglietto?", ["il bigliettaio", "il viaggiatore", "il controllore", "il conducente"], 1, "Il viaggiatore compra il biglietto."],
    ["Cosa dice il bigliettaio?", ["Biglietto per favore", "Dove vai?", "Quanto costa?", "Grazie"], 0, "Biglietto per favore."],
    ["A che ora parte il treno?", ["le sette", "le otto", "le nove", "le dieci"], 0, "Il treno parte alle sette."],
    ["Come si sente il viaggiatore?", ["stanchi", "felici", "tristi", "arrabbiati"], 1, "Il viaggiatore è felice."],
  ],
  writingTitle: "Email a un amico",
  writingScenario: "Descrivi un weekend recente con il tuo amico (60-80 parole).",
  bulletPoints: ["Quando e dove sei andato", "Cosa hai visitato", "Cosa hai mangiato", "Come ti sei sentito"],
  minWords: 60,
  maxWords: 80,
  sampleModelAnswer:
    "Caro amico, lo scorso weekend sono stato a Firenze con Anna. Abbiamo visitato il Duomo e siamo saliti sulla cupola. Domenica mattina abbiamo passeggiato nel centro storico e abbiamo visto il Ponte Vecchio. Nel pomeriggio abbiamo mangiato un gelato in piazza della Signoria. Siamo tornati a casa la sera, stanchi ma molto felici. Scrivimi presto!",
  part1Title: "Part 1: Pianificare insieme — Una gita fuori porta",
  part1Scenario: "Tu e il tuo partner organize una gita domenicale fuori città. Pianificate insieme il percorso.",
  discussionPoints: ["Meta e trasporti", "Cibo e budget", "Orario e tempo", "Cosa portare"],
  part2Title: "Part 2: Presentare un argomento — I viaggi",
  part2Topic: "I viaggi",
  slidesOrPrompts: ["Dove sei stato l'anno scorso?", "Preferisci mare o montagna?", "Qual è la tua meta ideale?", "Perché viaggi?"],
  usefulPhrases: ["Mi piace", "Preferisco", "Penso che", "Sono d'accordo"],
};

/* ------------------------------- ITALIAN B2 ------------------------------- */
const IT_B2: RawPaper = {
  passageTitle: "La città sostenibile di domani",
  passageText:
    "Negli ultimi anni le città italiane hanno investito heavily in progetti di sostenibilità ambientale. Le nuove piste ciclabili sono state realizzate per ridurre l'inquinamento acustico e l'accesso delle auto è stato limitato nel centro storico. I edifici pubblici ora utilizzano energie rinnovabili e i cittadini sono incoraggiati a separare i rifiuti. Tuttavia, i commercianti preoccupano che la riduzione dell'accesso delle auto possa ridurre il fatturato. La città deve bilanciare l'interesse ambientale con le esigenze economiche per garantire un futuro sostenibile per tutti i residenti.",
  readingQuestions: [
    ["Cosa hanno fatto le città italiane negli ultimi anni?", ["investito in sostenibilità", "costruito autostrade", "aumentato le tasse", "rimosso i parchi"], 0, "Le città hanno investito in sostenibilità ambientale."],
    ["A cosa servono le nuove piste ciclabili?", ["ridurre l'inquinamento", "aumentare il traffico", "parcheggiare le auto", "spostare i pedoni"], 0, "Per ridurre l'inquinamento acustico e l'accesso delle auto."],
    ["Qual è la preoccupazione dei commercianti?", ["riduzione del fatturato", "aumento delle tasse", "chiusura dei negozi", "trasferimento"], 0, "I commercianti preoccupano per la riduzione del fatturato."],
    ["Cosa devono bilanciare le città?", ["interesse ambientale ed economico", "traffico e pedoni", "tasse e servizi", "edifici e strade"], 0, "Bilanciare interesse ambientale con esigenze economiche."],
  ],
  gapTitle: "Completare il testo",
  gapText:
    "Le città italiane hanno investito [1] sostenibilità ambientale. Le nuove piste ciclabili sono [2] realizzate per ridurre l'inquinamento. I edifici pubblici ora utilizzano energie [3]. I cittadini sono incoraggiati a separare i [4]. I commercianti preoccupano che la riduzione dell'accesso delle auto possa ridurre il [5].",
  blanks: [
    [["in", "di", "per"], 0, "Si dice investire in sostenibilità."],
    [["state", "stati", "essere"], 0, "Si usa il passato prossimo."],
    [["rinnovabili", "fossili", "nucleari"], 0, "Energie rinnovabili."],
    [["rifiuti", "carta", "plastica"], 0, "Separare i rifiuti."],
    [["fatturato", "guadagno", "profitto"], 0, "Ridurre il fatturato."],
  ],
  audioTitle: "Intervista sul turismo sostenibile",
  transcript:
    "Giornalista: Buongiorno, dottor Rossi. In che modo la sua città sta affrontando il cambiamento climatico? Dottor Rossi: Stiamo investendo in piste ciclabili e trasporto pubblico elettrico. Abbiamo anche installato pannelli solari sugli edifici comunali. Giornalista: I cittadini sono soddisfatti? Dottor Rossi: Sì, ma i commercianti hanno preoccupazioni per l'accesso alle auto. Giornalista: Come bilanciate questi interessi? Dottor Rossi: Dialogando con tutte le parti coinvolte e cercando soluzioni innovative.",
  listeningQuestions: [
    ["Cosa sta facendo la città per il cambiamento climatico?", ["investendo in piste ciclabili e trasporto pubblico elettrico", "costruendo autostrade", "aumentando le tasse", "chiudendo i negozi"], 0, "Piste ciclabili e trasporto pubblico elettrico."],
    ["Dove sono installati i pannelli solari?", ["sugli edifici comunali", "sulle case private", "sulle scuole", "sui negozi"], 0, "Sugli edifici comunali."],
    ["Chi ha preoccupazioni?", ["i commercianti", "i cittadini", "gli studenti", "i turisti"], 0, "I commercianti."],
    ["Come si bilanciano gli interessi?", ["dialogando con tutte le parti", "imponendo tasse", "chiudendo il centro", "trasferendo i negozi"], 0, "Dialogando con tutte le parti."],
  ],
  writingTitle: "Scrivere un articolo",
  writingScenario: "Scrivi un articolo per il giornale della città sul progetto di sostenibilità ambientale. Descrivi cosa è stato fatto e le reazioni della comunità.",
  bulletPoints: [
    "Descrivi le iniziative di sostenibilità della città",
    "Menziona le reazioni dei cittadini e dei commercianti",
    "Proponi soluzioni per bilanciare gli interessi",
  ],
  minWords: 120,
  maxWords: 180,
  sampleModelAnswer: "La città ha investito in progetti di sostenibilità ambientale. Le nuove piste ciclabili riducono l'inquinamento acustico e atmosferico. I cittadini apprezzano le iniziative ecologiche. Tuttavia, i commercianti preoccupano per la riduzione dell'accesso delle auto e il possibile calo del fatturato. È importante bilanciare gli interessi ambientali con le esigenze economiche. Il dialogo tra amministrazione e comunità è fondamentale. In questo modo si può garantire un futuro sostenibile per tutti i residenti e visitatori della città.",
  part1Title: "Parte 1: Domande personali",
  part1Scenario: "Rispondi alle domande dell'esaminatore sulla tua città e l'ambiente.",
  discussionPoints: ["Vivi in una città grande o piccola?", "Cosa pensi dell'inquinamento?", "Usi la bicicletta?"],
  part2Title: "Parte 2: Presentazione",
  part2Topic: "Descrivi un progetto ambientale nella tua città",
  slidesOrPrompts: ["Progetto", "Vantaggi", "Sfide"],
  usefulPhrases: ["Secondo me", "Inoltre", "Tuttavia", "In conclusione"],
};

/* ------------------------------- PORTUGUESE A1 ------------------------------- */
const PT_A1: RawPaper = {
  passageTitle: "Um dia em Lisboa",
  passageText:
    "Ana e estudante em Lisboa. Todas as manhas sai de casa as oito. Vai para a universidade de autocarro. Ao meio-dia almoca no cafe com os amigos. De tarde vai para a biblioteca estudar. A noite cozinha peixe para a familia. As nove vai para a cama.",
  readingQuestions: [
    ["Onde estuda Ana?", ["em Lisboa", "no Porto", "no Algarve", "em Coimbra"], 0, "O texto diz que Ana e estudante em Lisboa."],
    ["A que horas sai de casa?", ["oito", "sete", "nove", "seis"], 0, "Ana sai as oito."],
    ["O que faz Ana de tarde?", ["vai para a biblioteca estudar", "vai ao cinema", "faz desporto", "trabalha"], 0, "De tarde vai para a biblioteca estudar."],
    ["O que cozinha Ana a noite?", ["peixe", "carne", "sopa", "massa"], 0, "A noite cozinha peixe para a familia."],
  ],
  gapTitle: "Um dia tipico",
  gapText:
    "Ana [1] as oito. Vai para a universidade [2] autocarro. Ao meio-dia almoca [3] cafe. De tarde vai para a [4] biblioteca. A noite cozinha [5] peixe.",
  blanks: [
    [["sai", "dorme", "acorda"], 0, "Ana sai de casa."],
    [["de", "em", "por"], 0, "Vai de autocarro."],
    [["no", "na", "ao"], 0, "Almoca no cafe."],
    [["a", "o", "em"], 0, "Vai para a biblioteca."],
    [["o", "a", "um"], 0, "Cozinha o peixe."],
  ],
  audioTitle: "Horario escolar",
  transcript:
    "Professor: Turma, hoje estudamos historia. Alunos: Tudo bem professor. Professor: Abrimos os livros na pagina vinte. Alunos: Encontrado! Professor: Leiam o primeiro paragrafo. Aluno: Professor, nao entendo esta palavra. Professor: Significa feliz. Alunos: Obrigado professor.",
  listeningQuestions: [
    ["A que horas comeca a aula?", ["oito", "oito e trinta", "nove", "nove e trinta"], 1, "O professor diz sao oito e trinta."],
    ["O que faz o aluno?", ["estuda", "come", "dorme", "joga"], 0, "O aluno estuda."],
    ["Onde se encontra a turma?", ["na escola", "em casa", "no parque", "no escritorio"], 0, "Na escola."],
    ["Que horas sao?", ["sao oito", "sao nove", "sao sete", "sao dez"], 0, "Sao oito."],
  ],
  writingTitle: "Email a um amigo",
  writingScenario: "O teu amigo Ana quer saber como passaste o dia. Escreve um email (40-60 palavras).",
  bulletPoints: ["Cumprimenta o amigo", "Descreve a manha", "Descreve a tarde", "Encerra o email"],
  minWords: 40,
  maxWords: 60,
  sampleModelAnswer:
    "Querido Ana, hoje fui para a universidade. De manha estudei portugues. De tarde joguei futebol. A noite vi um filme. Escreve-me depressa! Ate breve, Joao",
  part1Title: "Part 1: Planear em conjunto - Um passeio na cidade",
  part1Scenario: "Tu e o teu parceiro planeiam um passeio dominical. Juntos organizam o percurso.",
  discussionPoints: ["Quando se encontram", "Onde vao", "O que ver", "Tomar cafe"],
  part2Title: "Part 2: Apresentar um tema - A minha cidade",
  part2Topic: "A minha cidade",
  slidesOrPrompts: ["O que gostas na tua cidade?", "Quais sao os problemas?", "O que melhorarias?", "Qual e a tua opiniao final?"],
  usefulPhrases: ["Na minha opiniao", "Penso que", "Concordo", "Nao concordo"],
};

/* ------------------------------- PORTUGUESE A2 ------------------------------- */
const PT_A2: RawPaper = {
  passageTitle: "Um fim de semana no Porto",
  passageText:
    "No sabado passado Ana e Joao foram ao Porto de comboio. Visitaram a torre dos Clerigos e subiram ao topo. No domingo de manha passearam no centro historico e viram a ponte Luiz I. De tarde comeram um pastel de nata na ribeira. Voltaram a casa a noite, cansados mas felizes.",
  readingQuestions: [
    ["Onde foram Ana e Joao no sabado passado?", ["ao Porto", "a Lisboa", "ao Algarve", "a Coimbra"], 0, "O texto descreve um fim de semana no Porto."],
    ["O que visitaram de manha?", ["a torre dos Clerigos e o topo", "os museus", "o Palacio da Bolsa", "as muralhas"], 0, "Visitaram a torre dos Clerigos e subiram ao topo."],
    ["O que viram no domingo de manha?", ["ponte Luiz I", "a torre", "as muralhas", "os museus"], 1, "Passearam no centro historico e viram a ponte Luiz I."],
    ["Onde comeram o pastel?", ["na ribeira", "na torre", "na ponte", "na estacao"], 0, "De tarde comeram um pastel de nata na ribeira."],
  ],
  gapTitle: "Um fim de semana no Porto",
  gapText:
    "No sabado Ana e Joao [1] ao Porto de comboio. Visitaram a torre dos Clerigos e [2] subiram ao topo. No domingo [3] passearam no centro historico [4] a ponte Luiz I. De tarde [5] um pastel de nata na ribeira.",
  blanks: [
    [["foram", "iam", "irao"], 0, "Pretérito perfeito: Ana e Joao foram."],
    [["depois", "e", "mas"], 0, "Usa-se e para ligar as ações."],
    [["de", "em", "a"], 0, "Usa-se de para o tempo."],
    [["viram", "viram", "viram"], 0, "Viram e o pretérito perfeito de ver."],
    [["comeram", "beberam", "viram"], 0, "Comeram e o pretérito perfeito de comer."],
  ],
  audioTitle: "Viagem de comboio",
  transcript:
    "Revisor: Bom dia, bilhete por favor. Passageiro: Aqui esta o meu bilhete. Revisor: Obrigado, boa viagem. Passageiro: A que horas parte o comboio? Revisor: As sete e meia. Passageiro: Perfeito, obrigado. Revisor: De nada, boa viagem.",
  listeningQuestions: [
    ["Quem compra o bilhete?", ["o revisor", "o passageiro", "o controlador", "o condutor"], 1, "O passageiro compra o bilhete."],
    ["O que diz o revisor?", ["Bilhete por favor", "Onde vai?", "Quanto custa?", "Obrigado"], 0, "Bilhete por favor."],
    ["A que horas parte o comboio?", ["sete", "oito", "nove", "dez"], 0, "O comboio parte as sete."],
    ["Como se sente o passageiro?", ["cansados", "felizes", "tristes", "irritados"], 1, "O passageiro esta feliz."],
  ],
  writingTitle: "Email a um amigo",
  writingScenario: "Descreve um fim de semana recente com o teu amigo (60-80 palavras).",
  bulletPoints: ["Quando e onde foste", "O que visitaste", "O que comeste", "Como te sentiste"],
  minWords: 60,
  maxWords: 80,
  sampleModelAnswer:
    "Querido amigo, fim de semana passado fui ao Porto com a Ana. Visitei a torre dos Clerigos e a ribeira. Vi a ponte Luiz I. Comi uma francesinha deliciosa. No domingo passeamos pelo centro historico. Voltei para casa cansado mas muito feliz. Escreve-me em breve!",
  part1Title: "Part 1: Planear em conjunto - Uma saida a cidade",
  part1Scenario: "Tu e o teu parceiro planeiam uma saida dominical fora da cidade. Planeiam juntos o percurso.",
  discussionPoints: ["Destino e transportes", "Comida e orcamento", "Horario e tempo", "O que levar"],
  part2Title: "Part 2: Apresentar um tema - As viagens",
  part2Topic: "As viagens",
  slidesOrPrompts: ["Onde foste no ano passado?", "Preferes mar ou montanha?", "Qual e o teu destino ideal?", "Porque viajas?"],
  usefulPhrases: ["Gosto de", "Prefiro", "Penso que", "Concordo"],
};

/* ------------------------------- PORTUGUESE B2 ------------------------------- */
const PT_B2: RawPaper = {
  passageTitle: "A cidade sustentavel de amanha",
  passageText:
    "Nos ultimos anos as cidades portuguesas investiram pesadamente em projetos de sustentabilidade ambiental. As novas ciclovias foram criadas para reduzir a poluicao acustica e o acesso de automoveis foi limitado no centro historico. Os edificios publicos agora utilizam energias renovaveis e os cidadaos sao encorajados a separar o lixo. No entanto, os comerciantes temem que a reducao do acesso de automoveis possa diminuir o volume de negocios. A cidade deve equilibrar o interesse ambiental com as necessidades economicas para garantir um futuro muito sustentavel para todos os residentes locais.",
  readingQuestions: [
    ["O que fizeram as cidades portuguesas nos ultimos anos?", ["investiram em sustentabilidade", "construiram autoestradas", "aumentaram impostos", "removeram parques"], 0, "As cidades investiram em sustentabilidade ambiental."],
    ["Para que servem as novas ciclovias?", ["reduzir a poluicao", "aumentar o trafego", "estacionar carros", "mover pedestres"], 0, "Para reduzir a poluicao acustica e o acesso auto."],
    ["Qual e a preocupacao dos comerciantes?", ["reducao de negocios", "aumento de custos", "falta de clientes", "mudanca de horarios"], 0, "Os comerciantes temem que a reducao do acesso auto possa diminuir o volume de negocios."],
    ["O que deve equilibrar a cidade?", ["interesse ambiental com necessidades economicas", "crescimento com tradicao", "povo com instituicoes", "urbano com rural"], 0, "O ambiente com as necessidades economicas."],
  ],
  gapTitle: "Cidade do futuro",
  gapText:
    "As cidades modernas [1] a investir em projetos sustentaveis. As ciclovias [2] para reduzir a poluicao. Os edificios publicos [3] energias renovaveis. Os cidadaos [4] a separar o lixo. No entanto, os comerciantes [5] que as restricoes possam prejudicar o negocio.",
  blanks: [
    [["estao", "foram", "sao"], 0, "Verbo estar conjugado no presente."],
    [["foram criadas", "sao", "foram criadas"], 0, "Voz passiva com ser no participio passado."],
    [["utilizam", "usam", "utilizam"], 0, "Verbo na terceira pessoa do plural."],
    [["encorajados", "pedem", "pagam"], 0, "Participio passado com auxiliar ser."],
    [["temem", "esperam", "garantem"], 0, "Verbo no presente do indicativo."],
  ],
  audioTitle: "Discussao politica",
  transcript:
    "Moderador: O tema de hoje e a sustentabilidade urbana. Especialista: As cidades devem mudar o modelo de transporte. Moderador: Concorda com ele? Especialista: Certamente, e indispensavel para o futuro.",
  listeningQuestions: [
    ["Qual e o tema da discussao?", ["sustentabilidade urbana", "economia", "politica externa", "cultura"], 0, "O tema e a sustentabilidade urbana."],
    ["O que deve fazer o especialista?", ["mudar modelo", "manter estado", "aumentar impostos", "remover leis"], 0, "As cidades devem mudar o modelo."],
    ["Quem fala apos o especialista?", ["moderador", "publico", "politico", "estudante"], 0, "O moderador pede confirmacao."],
    ["Que palavra-chave usa o especialista?", ["indispensavel", "opcional", "superfluo", "dificil"], 0, "O especialista usa a palavra indispensavel."],
  ],
  writingTitle: "Ensaio sobre sustentabilidade",
  writingScenario: "Escreve um ensaio (120-150 palavras) sobre os prós e contras das cidades sustentaveis.",
  bulletPoints: ["Vantagens ambientais", "Desvantagens economicas", "Solucoes possiveis", "Conclusao final"],
  minWords: 120,
  maxWords: 150,
    sampleModelAnswer: "As cidades sustentaveis oferecem muitas vantagens para o ambiente e para os cidadaos. As pistas ciclabiles reduzem significativamente a poluicao acustica e atmosferica. No entanto, os comerciantes preocupam-se com a reducao do acesso de automoveis e o aumento dos custos para as empresas. E importante encontrar um equilibrio entre os interesses ambientais e economicos. O dialogo entre administracao e comunidade e fundamental para garantir um futuro sustentavel para todos os residentes hoje.",
  part1Title: "Part 1: Planear em conjunto - Um projeto municipal",
  part1Scenario: "Tu e o teu parceiro discutem um projeto de renovacao urbana. Acordam os pontos principais.",
  discussionPoints: ["Objetivos do projeto", "Orcamento estimado", "Prazos", "Envolvimento da populacao"],
  part2Title: "Part 2: Apresentar um tema - O futuro das cidades",
  part2Topic: "O futuro das cidades",
  slidesOrPrompts: ["Problemas atuais", "Solucoes tecnologicas", "Papel da populacao", "Previsoes a 10 anos"],
  usefulPhrases: ["E fundamental", "Alem disso", "No entanto", "Em conclusao"],
};

/* ------------------------------- JAPANESE A1 ------------------------------- */
const JA_A1: RawPaper = {
  passageTitle: "一日(いちにち)のルーティン",
  passageText:
    "田中(たなか)は東京(とうきょう)に住(す)んでいます。毎朝(まいあさ)七時(しち)時に起(お)きます。電車(でんしゃ)で大学(だいがく)へ行(い)きます。昼休(ひるやす)みには本(ほん)を読(よ)みます。夜(よる)には料理(りょうり)を作(つ)くります。十時(とじ)には寝(ね)ます。",
  readingQuestions: [
    ["田中(たなか)はどこ(どこ)に住(す)んでいますか。", ["東京(とうきょう)", "大阪(おおさか)", "名古屋(なごや)", "福岡(ふくおか)"], 0, "Il testo dice che Tanaka vive a Tokyo."],
    ["毎朝(まいあさ)何時(なんじ)に起(お)きますか。", ["七時(しち)時(じ)", "八時(はち)時(じ)", "六時(ろく)時(じ)", "九時(くじ)"], 0, "Tanaka si sveglia alle sette."],
    ["大学(だいがく)へ何で行(い)きますか。", ["電車(でんしゃ)", "バス", "自転車(じてんしゃ)", "歩(ある)き"], 0, "Va in universita con il treno."],
    ["夜(よる)に何(なに)を作(つ)くりますか。", ["料理(りょうり)", "掃除(そうじ)", "洗濯(せんたく)", "買い物(かいもの)"], 0, "La sera cucina."],
  ],
  gapTitle: "一日のルーティン",
  gapText:
    "田中(たなか)は毎朝(まいあさ)七時(しち)時に[1]起(お)きます。電車(でんしゃ)で大学(だいがく)へ[2]行(い)きます。昼休(ひるやす)みには本(ほん)を[3]読(よ)みます。夜(よる)には[4]料理(りょうり)を[5]作(つ)くります。",
  blanks: [
    [["で", "を", "に"], 0, "で segna il luogo dell'azione."],
    [["へ", "に", "で"], 0, "へ indica la direzione."],
    [["を", "が", "に"], 0, "を segna l'oggetto."],
    [["に", "を", "へ"], 0, "ni indica il momento."],
    [["作(つ)く", "読(よ)む", "起(お)き"], 0, "作(つ)く significa creare."],
  ],
  audioTitle: "学校の時間割",
  transcript:
    "先生(せんせい): クラス、今日は歴史を勉強します。学生(がくせい): わかりました。先生(せんせい): 教科書を二十ページ開いてください。学生(がくせい): 見つけました。先生(せんせい): 最初の段落を読みましょう。学生(がくせい): 先生、この言葉がわかりません。先生(せんせい): 幸せという意味です。学生(がくせい): ありがとうございます。",
  listeningQuestions: [
    ["何時(なんじ)から始(はじ)まりますか。", ["七時(しち)時(じ)", "八時(はち)時(じ)", "九時(くじ)", "十時(じじ)"], 0, "L'inizio e alle sette."],
    ["学生(がくせい)は何を(なに)を勉強(べんきょう)しますか。", ["日本語(にほんご)", "英語(えいご)", "数字(すうじ)", "歴史(れきし)"], 0, "Giapponese."],
    ["教室(きょうしつ)はどこ(どこ)にありますか。", ["二階(にかい)", "一階(いち階(いち)", "三階(さん階)", "地下(ちか)"], 1, "Al secondo piano."],
    ["先生(せんせい)は何(なに)を言(い)いますか。", ["七時(しち)時(じ)です", "八時(はち)時(じ)です", "九時(くじ)です", "十時(じじ)です"], 0, "Sono le sette."],
  ],
  writingTitle: "メールへの招待",
  writingScenario: "友達(ともだち)に週末(しゅうまつ)の計画(けいばく)を提案(ていあん)してください。メール(メール)を書(か)いてください。",
  bulletPoints: ["友達(ともだち)に挨拶(あいさつ)", "週末(しゅうまつ)の予定(よてい)を提案(ていあん)", "曜日(よび)と時間(じかん)を提案(ていあん)", "返事(へんじ)を求(もと)める"],
  minWords: 40,
  maxWords: 60,
  sampleModelAnswer:
    "田中(たなか)さんへ、週末(しゅうまつ)は映画を見に行(い)かない?土曜(どよう)曜(よう)は十時(とじ)時に(映画館(えいがかん)で、日曜(にちよう)は家(いえ)でゆっくりしてください。よろしく(よろ)しくお願いします。",
  part1Title: "Part 1: 一緒に計画(けいかく)する - 読書会",
  part1Scenario: "あなたとパートナーは図書館(としょかんで読書会(どくしょかい)を開(ひら)きたいと思(おも)っています。一緒(いっしょ)に計画(けいかく)してください。",
  discussionPoints: ["いつ、どこで開(ひら)くか", "どんな本(ほん)を読(よ)むか", "だれを招待(しょうたい)するか", "飲み物(のみもの)はどうするか"],
  part2Title: "Part 2: テーマを発表(はっぴょう)する - 将来(しょうらい)の夢(ゆめ)",
  part2Topic: "将来(しょうらい)の夢(ゆめ)",
  slidesOrPrompts: ["将来(しょうらい)何(なに)になりたいか", "なぜその仕事(しごと)を選(えら)んだか", "頑張(がんば)ることは何か", "夢(ゆめ)を諦(あき)めるか"],
  usefulPhrases: ["私の意見(けんでは)...", "どう思(おも)いますか", "一つ(ひとつ)の方法(ほうほう)は...", "賛成(さんせい)です", "まとめると..."],
};

/* ------------------------------- JAPANESE A2 ------------------------------- */
const JA_A2: RawPaper = {
  passageTitle: "週末(しゅうまつ)の旅行(りょこう)",
  passageText:
    "先週(せんしゅう)佐藤(さとう)さんと京都(きょうと)へ行(い)きました。電車(でんしゃ)で四時間(じかん)かかりました。ホテル(ほてる)にチェックインして、観光(かんこう)を始(はじ)めました。金曜日(金曜日(きんにち)に京都(きょうと)塔(とう)を見(み)ました。土曜日(どようび)に清水寺(きよみずでら)を訪(おとづ)れました。日曜日(にちようび)はホテルで休(やす)みました。帰(かえ)りは新幹線(しんかんせん)で東京(とうきょう)に戻(もど)りました。",
  readingQuestions: [
    ["先週(せんしゅう)誰(だれ)と京都(きょうと)へ行(い)きましたか。", ["佐藤(さとう)さん", "鈴木(すずき)さん", "田中(たなか)さん", "山本(やまもと)さん"], 0, "Il testo descrive un viaggio a Kyoto con Sato-san."],
    ["何時間(なんじかん)かかりましたか。", ["二時間(にじかん)", "三時間(さんじかん)", "四時間(じかん)", "五時間(ごじかん)"], 0, "Quattro ore."],
    ["金曜(金曜日(きんにち)に何(なに)を見(み)ましたか。", ["京都(きょうと)塔(とう)", "清水寺(きよみずでら)", "城(しろ)", "公園(こうえん)"], 0, "La torre di Kyoto."],
    ["日曜(にちようび)は何を(なに)をしましたか。", ["ホテルで休(やす)みました", "買い物(かいもの)をしました", "観光(かんこう)をしました", "レストランで食事(しょくじ)をしました"], 0, "Riposo in hotel."],
  ],
  gapTitle: "週末(しゅうまつ)の旅行(りょこう)",
  gapText:
    "先週(せんしゅう)佐藤(さとう)さんと京都(きょうと)へ[1]行(い)きました。電車(でんしゃ)で[2]四時間(じかん)かかりました。ホテル(ほてる)に[3]チェックインして、観光(かんこう)を[4]始(はじ)めました。金曜日(金曜日(金曜日(きんにち))に京都(きょうと)塔(とう)を[5]見(み)ました。",
  blanks: [
    [["で", "を", "に"], 0, "de indica la direzione."],
    [["へ", "に", "で"], 0, "he indica la direzione."],
    [["で", "を", "が"], 0, "de segna l'oggetto."],
    [["に", "を", "へ"], 0, "ni indica il momento."],
    [["を見(み)た", "行(い)った", "買(か)った"], 0, "Vide e il passato di vedere."],
  ],
  audioTitle: "旅行(りょこう)の予定(よてい)",
  transcript:
    "スタッフ: チェックインありがとうございます。ゲスト: ありがとうございます。",
  listeningQuestions: [
    ["何(なに)時(じ)にチェックインしますか。", ["十三時(じゅうさんじ)", "十四時(じゅうよじ)", "十五時(じゅうごじ)", "十六時(じゅうろくじ)"], 0, "Alle tre del pomeriggio."],
    ["部屋(へや)は何(なに)階(かい)ですか。", ["一階(いちかい)", "二階(に階)", "三階(さん階)", "四階(よんかい)"], 1, "Al primo piano."],
    ["朝(あさ)ご飯(ごはん)はどこ(どこ)で食(た)べますか。", ["部屋(へや)で", "レストランで", "カフェで", "食堂(しょくどう)で"], 0, "In stanza."],
    ["何(なに)時(じ)にチェックアウトしますか。", ["十時(じじ)", "十一時(じゅういちじ)", "十二時(じゅうにじ)", "十三時(じゅうさんじ)"], 0, "Alle undici."],
  ],
  writingTitle: "旅行(りょこう)の報告(ほうこく)",
  writingScenario: "先週(せんしゅう)の旅行(りょこう)について友達(ともだち)に報告(ほうこく)してください。",
  bulletPoints: ["友達(ともだち)に挨拶(あいさつ)", "行(い)きました(ところ)を報告(ほうこく)", "どこ(どこ)で見(み)ましたか", "どうしましたか"],
  minWords: 60,
  maxWords: 80,
  sampleModelAnswer:
    "佐藤(さとう)さんへ、先週(せんしゅう)は京都(きょうと)へ行(い)きました。電車(でんしゃ)で四時間(じかん)かかりました。金曜日(きんにち)に京都(きょうと)塔(とう)を見(み)ました。土曜日(どようび)に清水寺(きよみずでら)を訪(おとづ)れました。日曜日(にちようび)はホテルで休(やす)みました。帰(かえ)りは新幹線(しんかんせん)で東京(とうきょう)に戻(もど)りました。",
  part1Title: "Part 1: 一緒に計画(けいかく)する - ピクニック",
  part1Scenario: "あなたとパートナーはピクニックを開(ひら)きたいと思(おも)っています。一緒(いっしょ)に計画(けいかく)してください。",
  discussionPoints: ["いつ(いつ)、どこ(どこ)で開(ひら)くか", "何を(なに)を食(た)べるか", "何を(なに)を持(も)っていくか", "天気(てんき)はどうするか"],
  part2Title: "Part 2: テーマを発表(はっぴょう)する - 好きな季節(きせつ)",
  part2Topic: "好きな季節(きせつ)",
  slidesOrPrompts: ["なぜその季節(きせつ)が好き(すき)か", "その季節(きせつ)に何(なに)をするか", "その季節(きせつ)の思い出(おもいで)", "来年(らいねん)もその季節(きせつ)を楽(たの)しむか"],
  usefulPhrases: ["私の意見(けんでは)...", "どう思(おも)いますか", "一つ(ひとつ)の方法(ほうほう)は...", "賛成(さんせい)です", "まとめると..."],
};

/* ------------------------------- JAPANESE B2 ------------------------------- */
const JA_B2: RawPaper = {
  passageTitle: "高齢者(こうれいしゃ)のソーシャルメディア利用(りよう)",
  passageText:
    "最近(さいきん)、高齢者(こうれいしゃ)のソーシャルメディア利用(りよう)が増(ふ)えています。多く(おおく)の高齢者(こうれいしゃ)は、家族(かぞく)とのつながりを保(たも)つためにLINE(ライン)を使(つか)っています。写真(しゃしん)や動画(どうが)を共有(きょうゆう)して、孫(まご)の様子(ようこ)を見(み)ています。しかし、パスワード(パスワード)を忘(わす)れたり、操作(そうさ)に困(こま)ったりする人(ひとも)が少(すこ)しいます。地域(ちいき)のコミュニティで、スマートフォン(スマートフォン)の使(つか)い方教室(しつしつ)を開(ひら)いています。",
  readingQuestions: [
    ["最近(さいきん)、高齢者(こうれいしゃ)のソーシャルメディア利用(りよう)はどう(どう)ですか。", ["減(へ)っています", "増(ふ)えています", "変(か)わっていません", "止(と)まっています"], 0, "Il testo dice che l'utilizzo e aumentato."],
    ["高齢者(こうれいしゃ)は主に(しゅに)何(なに)のためにLINE(ライン)を使(つか)っていますか。", ["家族(かぞく)とのつながりを保(たも)つため", "仕事(しごと)のため", "買い物(かいもの)のため", "エンターテインメントのため"], 0, "Per mantenere il contatto con la famiglia."],
    ["何を(なに)を共有(きょうゆう)していますか。", ["写真(しゃしん)や動画(どうが)", "音楽(おんがく)", "記事(きじ)", "リンク"], 0, "Foto e video."],
    ["どのような問題(もんだい)がありますか。", ["パスワード(パスワード)を忘(わす)れる", "操作(そうさ)に困(こま)る", "料金(りょうきん)が高(たか)い", "繋(つな)がらない"], 1, "Password dimenticata."],
  ],
  gapTitle: "高齢者(こうれいしゃ)のソーシャルメディア",
  gapText:
    "最近(さいきん)、高�年者(こうれいしゃ)のソーシャルメディア利用(りよう)が[1]増(ふ)えています。家族(かぞく)とのつながりを[2]保(たも)つためにLINE(ライン)を[3]使(つか)っています。写真(しゃしん)や動画(どうが)を[4]共有(きょうゆう)して、孫(まご)の様子(ようこ)を見(み)ています。しかし、パスワード(パスワード)を[5]忘(わす)れたり、操作(そうさ)に困(こま)ったりする人(ひとも)が少(すこ)しいます。",
  blanks: [
    [["増(ふ)えています", "減(へ)っています", "変(か)わっています"], 0, "Il testo dice che aumenta."],
    [["保(たも)つため", "失(失)うため", "変(か)えるため"], 0, "Per mantenere."],
    [["使(つか)っています", "使(つか)いません", "使(つか)える"], 0, "Si usa il verbo."],
    [["共有(きょうゆう)しています", "共有(きょうゆう)しません", "共有(きょうゆう)できる"], 0, "Si usa共有."],
    [["忘(わす)れたり", "覚(おぼ)えたり", "変(か)えたり"], 0, "Si usa忘れる."],
  ],
  audioTitle: "高齢者(こうれいしゃ)とテクノロジー",
  transcript:
    "コーディネーター: 高齢者(こうれいしゃ)はテクノロジーを使(つか)っていますか。参加者(さんかしゃ): はい、使(つか)っています。",
  listeningQuestions: [
    ["コーディネーター(コーディネーター)は何(なに)を聞(き)いていますか。", ["高齢者(こうれいしゃ)のテクノロジー利用(りよう)", "若者(わかもの)のテクノロジー利用(りよう)", "テクノロジー全般(ぜんぱん)", "使(つか)い方"], 0, "L'utilizzo dei senior."],
    ["参加者(さんかしゃ)はどう(どう)答(こた)えましたか。", ["はい、使(つか)っています", "いいえ、使(つか)っていません", "時々(ときどき)", "全く(まったく)いいえ"], 0, "Sì, la usa."],
    ["どのようなデバイス(デバイス)を使(つか)っていますか。", ["スマートフォン(スマートフォン)", "タブレット(タブレット)", "パソコン(パソコン)", "テレビ(テレビ)"], 0, "Smartphone."],
    ["何(なに)の問題(もんだい)がありますか。", ["パスワード(パスワード)", "操作(そうさ)", "料金(りょうきん)", "接続(てっぴょう)"], 1, "Password."],
  ],
  writingTitle: "ソーシャルメディアの利用(りよう)について",
  writingScenario: "ソーシャルメディアの利用(りよう)について120-150語(ご)で意見(いけん)を書(か)いてください。",
  bulletPoints: ["利用(りょう)の利点(りてん)", "利用(りょう)の欠点(けってん)", "若者(わかもの)と高齢者(こうれいしゃ)の違(ちがい)", "将来(しょうらい)の展望(てんぼう)"],
  minWords: 120,
  maxWords: 150,
  sampleModelAnswer:
    "ソーシャルメディアの利用(りよう)は現代(げんだい)の重要(じゅうよう)なコミュニケーション(コミュニケーション)手段(て means)です。利点(りてん)は家族(かぞく)や友人(ともと)と簡単(かんたん)に繋(つな)がれることです。欠点(けってん)はパスワード(パスワード)を忘(わす)れたり、誤情報(ごじょうほう)が流行(なが)ったりすることです。若者(わかもの)は早く習(な)びますが、高齢者(こうれいしゃ)は困(こま)ることがあります。将来(しょうらい)はもっと便利(べんり)になると思(おも)います。",
  part1Title: "Part 1: 一緒に計画(けいかく)する - コミュニティ活動",
  part1Scenario: "あなたとパートナーはコミュニティ活動を開(ひら)きたいと思(おも)っています。一緒(いっしょ)に計画(けいかく)してください。",
  discussionPoints: ["何(なに)の活動(かつどう)をするか", "いつ(いつ)から始(はじ)めるか", "だれを巻(ま)き込(こ)むか", "予算(よさん)はどうするか"],
  part2Title: "Part 2: テーマを発表(はっぴょう)する - テクノロジーの未来(みらい)",
  part2Topic: "テクノロジーの未来(みらい)",
  slidesOrPrompts: ["どのようなテクノロジー(テクノロジー)が未来(みらい)か", "誰(だれ)が恩恵(えんぺき)を受(う)け取(と)るか", "注意(ちゅうい)すべき点(てん)", "社会(しゃかい)全体(ぜんたい)の変化(へんか)"],
  usefulPhrases: ["私の意見(けんでは)...", "どう思(おも)いますか", "一つ(ひとつ)の方法(ほうほう)は...", "賛成(さんせい)です", "まとめると..."],
};

/* ------------------------------- ARABIC A1 ------------------------------- */
const AR_A1: RawPaper = {
  passageTitle: "يوم في دبي",
  passageText:
    "أحمد طالب في دبي. كل صباح يخرج من المنزل في الساعة الثامنة. يركب الحافلة للذهاب إلى الجامعة. في الظهيرة يتناول الغداء في المطعم مع الأصدقاء. في العصر يذهب إلى المكتبة للدراسة. في المساء يطبخ الأرز للعائلة. في التاسعة ينام. في عطلة نهاية الأسبوع يزور عائلته.",
  readingQuestions: [
    ["أين يدرس أحمد؟", ["في دبي", "في أبو ظبي", "في الشارقة", "في عجمان"], 0, "النص يقول إن أحمد طالب في دبي."],
    ["في أي ساعة يخرج من المنزل؟", ["الثامنة", "السابعة", "التاسعة", "العاشرة"], 0, "أحمد يخرج في الساعة الثامنة."],
    ["ماذا يفعل أحمد في العصر؟", ["يذهب إلى المكتبة للدراسة", "يذهب إلى السينما", "يمارس الرياضة", "يعمل"], 0, "في العصر يذهب إلى المكتبة للدراسة."],
    ["ماذا يطبخ أحمد في المساء؟", ["الأرز", "السمك", "اللحم", "الحساء"], 0, "في المساء يطبخ الأرز للعائلة."],
  ],
  gapTitle: "يوم نموذجي",
  gapText:
    "أحمد [1] في الساعة الثامنة. يركب الحافلة [2] للذهاب إلى الجامعة. في الظهيرة يتناول الغداء [3] المطعم. في العصر يذهب إلى [4] المكتبة. في المساء يطبخ [5] الأرز.",
  blanks: [
    [["يخرج", "ينام", "يأكل"], 0, "أحمد يخرج من المنزل."],
    [["في", "على", "من"], 0, "يركب الحافلة للذهاب."],
    [["في", "على", "من"], 0, "في المطعم."],
    [["إلى", "في", "على"], 0, "يذهب إلى المكتبة."],
    [["ل", "ب", "في"], 0, "يطبخ الأرز."],
  ],
  audioTitle: "الجدول المدرسي",
  transcript:
    "المعلم: الفصل، اليوم ندرس التاريخ. الطلاب: حسناً أستاذ. المعلم: افتحوا الكتب على صفحة عشرين. الطلاب: وجدنا! المعلم: اقرأوا الفقرة الأولى. طالب: أستاذ، لا أفهم هذه الكلمة. المعلم: تعني سعيد. الطلاب: شكراً أستاذ.",
  listeningQuestions: [
    ["في أي ساعة تبدأ الدرس؟", ["الثامنة", "الثامنة والنصف", "التاسعة", "التاسعة والنصف"], 1, "المعلم يقول إنها الساعة الثامنة والنصف."],
    ["ماذا يفعل الطالب؟", ["يدرس", "يأكل", "ينام", "يلعب"], 0, "الطالب يدرس."],
    ["أين الفصل؟", ["في المدرسة", "في المنزل", "في الحديقة", "في المكتب"], 0, "في المدرسة."],
    ["كم الساعة؟", ["الثامنة", "التاسعة", "السابعة", "العاشرة"], 0, "الثامنة."],
  ],
  writingTitle: "رسالة إلى صديق",
  writingScenario: "أنت تريد أن تخبر صديقك أحمد عن يومك. اكتب رسالة (40-60 كلمة).",
  bulletPoints: ["تحية للصديق", "وصف الصبح", "وصف العصر", "إغلاق الرسالة"],
  minWords: 40,
  maxWords: 60,
  sampleModelAnswer:
    "عزيزي أحمد، اليوم ذهبت إلى الجامعة. في الصبح درست العربية. في العصر لعبت كرة القدم. في المساء شاهدت فيلمًا. اكتب لي قريبًا! مع التحية، محمد",
  part1Title: "Part 1: التخطيط المشترك — نزهة في المدينة",
  part1Scenario: "أنت وشريكك تخططان لنزهة يوم الأحد. خططا معًا للمسار.",
  discussionPoints: ["متى نلتقي", "أين نذهب", "ماذا نرى", "شرب الشاي"],
  part2Title: "Part 2: تقديم موضوع — مدينتي",
  part2Topic: "مدينتي",
  slidesOrPrompts: ["ماذا يعجبك في مدينتك؟", "ما هي المشاكل؟", "ماذا ستغير؟", "ما رأيك final؟"],
  usefulPhrases: ["في رأيي", "أعتقد", "أوافق", "لا أوافق"],
};

/* ------------------------------- ARABIC A2 ------------------------------- */
const AR_A2: RawPaper = {
  passageTitle: "عطلة نهاية الأسبوع في عمان",
  passageText:
    "في يوم السبت الماضي، ذهبت فاطمة وعلي إلى عمان بالسيارة. زارا المسرح الروماني وصعدا إلى القلعة. في يوم الأحد صباحًا، تجولا في وسط المدينة ورأيا المدرج. في الظهيرة تناولا الكنافة في ساحة الهاشمي. عادا إلى المنزل في المساء، متعبين لكن سعيدين. كانت رحلة رائعة ومفيدة. استمتعا كثيرًا.",
  readingQuestions: [
    ["أين ذهبت فاطمة وعلي في يوم السبت الماضي؟", ["إلى عمان", "إلى إربد", "إلى الزرقاء", "إلى عجلون"], 0, "النص يصف عطلة نهاية الأسبوع في عمان."],
    ["ماذا زارا في الصبح؟", ["المسرح الروماني والقلعة", "المتاحف", "القصر", "الأسوار"], 0, "زارا المسرح الروماني وصعدا إلى القلعة."],
    ["ماذا رأيا في يوم الأحد صباحًا؟", ["المدرج", "المسرح", "الأسوار", "المتاحف"], 1, "تجولا في وسط المدينة ورأيا المدرج."],
    ["أين تناولا الكنافة؟", ["ساحة الهاشمي", "المسرح", "القلعة", "شارع الميدان"], 0, "في الظهيرة تناولا الكنافة في ساحة الهاشمي."],
  ],
  gapTitle: "عطلة نهاية الأسبوع في عمان",
  gapText:
    "في يوم السبت [1] فاطمة وعلي إلى عمان بالسيارة. زارا المسرح الروماني [2] صعدا إلى القلعة. في يوم الأحد [3] تجولا في وسط المدينة [4] المدرج. في الظهيرة [5] الكنافة في ساحة الهاشمي.",
  blanks: [
    [["ذهبت", "ذهبا", "ذهبتا"], 0, "ماضي: ذهبت فاطمة وعلي."],
    [["و", "ثم", "لكن"], 0, "يستخدم و للربط."],
    [["صباحًا", "مساءً", "ظهرًا"], 0, "صباحًا للوقت."],
    [["ورأيا", "ورأين", "ورأوا"], 0, "ماضي: رأيا."],
    [["تناولا", "تشربا", "أكلا"], 0, "تناولا لل eating."],
  ],
  audioTitle: "رحلة بالسيارة",
  transcript:
    "الموظف: تذكرة من فضلك. المسافر: ها هي التذكرة. الموظف: شكرًا، رحلة سعيدة. المسافر: ما هي التكلفة؟ الموظف: عشرون دينارًا. المسافر: ها هي. الموظف: في أي ساعة؟ المسافر: في الثامنة. الموظف: ما اسمك؟ المسافر: فاطمة.",
  listeningQuestions: [
    ["من يشتري التذكرة؟", ["الموظف", "المسافر", "المراقب", "السائق"], 1, "المسافر يشتري التذكرة."],
    ["ماذا يقول الموظف؟", ["تذكرة من فضلك", "أين تذهب؟", "كم تكلفة؟", "شكرًا"], 0, "تذكرة من فضلك."],
    ["في أي ساعة يغادر القطار؟", ["السابعة", "الثامنة", "التاسعة", "العاشرة"], 0, "القطار يغادر في الساعة السابعة."],
    ["كيف يشعر المسافر؟", ["متعب", "سعيد", "حزين", "غاضب"], 1, "المسافر سعيد."],
  ],
  writingTitle: "رسالة إلى صديق",
  writingScenario: "صف عطلة نهاية الأسبوع (60-80 كلمة).",
  bulletPoints: ["متى وأين ذهبت", "ماذا زرت", "ماذا أكلت", "كيف شعرت"],
  minWords: 60,
  maxWords: 80,
  sampleModelAnswer:
    "عزيزتي، في عطلة نهاية الأسبوع ذهبت إلى عمان. زرت المسرح الروماني والقلعة. رأيت المدرج. أكلت كنافة لذيذة. عدت إلى المنزل متعبة لكن سعيدة. كانت رحلة ممتعة ومفيدة. أتمنى لك عطلة سعيدة. أهلا بك. إلى اللقاء. اكتب لي!",
  part1Title: "Part 1: التخطيط المشترك — نزهة",
  part1Scenario: "أنت وشريكك تخططان لنزهة يوم الأحد. خططا معًا للمسار.",
  discussionPoints: ["الوجهة والمواصلات", "الطعام والميزانية", "الوقت والطقس", "ماذا نحمل"],
  part2Title: "Part 2: تقديم موضوع — السفر",
  part2Topic: "السفر",
  slidesOrPrompts: ["أين كنت العام الماضي؟", "هل تفضل البحر أم الجبال؟", "ما هي وجهتك المثالية؟", "لماذا تسافر؟"],
  usefulPhrases: ["أحب", "أفضل", "أعتقد", "أوافق"],
};

/* ------------------------------- ARABIC B2 ------------------------------- */
const AR_B2: RawPaper = {
  passageTitle: "المدينة المستدامة of tomorrow",
  passageText:
    "في الآونة الأخيرة، استثمرت المدن العربية بشكل كبير في مشاريع الاستدامة البيئية. تم إنشاء مسارات دراجات جديدة للحد من الضوضاء والحد من الوصول للسيارات في وسط المدينة. تستخدم المباني العامة الآن الطاقة المتجددة ويشجع المواطنون على فرز النفايات. ومع ذلك، يخشى التجار من أن تقليل الوصول للسيارات قد يقلل من حجم الأعمال. يجب على المدينة موازنة المصلحة البيئية مع الاحتياجات الاقتصادية لضمان مستقبل مستدام لجميع السكان.",
  readingQuestions: [
    ["ماذا فعلت المدن العربية في الآونة الأخيرة؟", ["استثمرت في الاستدامة", "بنت طرقًا سريعة", "رفعت الضرائب", "أزالت الحدائق"], 0, "المدن استثمرت في الاستدامة البيئية."],
    ["لماذا تم إنشاء مسارات الدراجات؟", ["للحد من الضوضاء", "لزيادة حركة المرور", "لوقوف السيارات", "لنقل المشاة"], 0, "للححد من الضوضاء والوصول للسيارات."],
    ["ما هي مخاوف التجار؟", ["تقليل حجم الأعمال", "زيادة التكاليف", "نقص العملاء", "تغيير الساعات"], 0, "التجار يخشون من تقليل حجم الأعمال."],
    ["ماذا يجب على المدينة موازنته؟", ["المصلحة البيئية مع الاحتياجات الاقتصادية", "النمو مع التقاليد", "الشعب مع المؤسسات", "الحضري مع الريفي"], 0, "البيئة مع الاحتياجات الاقتصادية."],
  ],
  gapTitle: "مدينة المستقبل",
  gapText:
    "المدن modernة [1] في invest في مشاريع مستدامة. مسارات الدراجات [2] للحد من الضوضاء. المباني العامة [3] طاقة متجددة. المواطنون [4] إلى فرز النفايات. ومع ذلك، التجار [5] من أن القيود قد تؤثر على الأعمال.",
  blanks: [
    [["استثمرت", "استمرت", "استخدمت"], 0, "استثمرت في."],
    [["تم إنشاؤها", "هي", "تم إنشاؤها"], 0, "تم إنشاؤها."],
    [["استخدم", "استخدمت", "استخدمت"], 0, "استخدمت طاقة."],
    [["يشجعون", "يشجع", "يشجعون"], 0, "يشجعون على."],
    [["يخشون", "يأملون", "يضمنون"], 0, "يخشون من."],
  ],
  audioTitle: "مناقشة سياسية",
  transcript:
    "المذيع: موضوع اليوم هو الاستدامة الحضرية. الخبير: يجب على المدن تغيير النموذج. المذيع: هل تتفق معه؟ الخبير: بالتأكيد، إنها ضرورية. المذيع: what about costs? الخبير: costs are justified.",
  listeningQuestions: [
    ["ما هو موضوع المناقشة؟", ["الاستدامة الحضرية", "الاقتصاد", "السياسة الخارجية", "الثقافة"], 0, "الموضوع هو الاستدامة الحضرية."],
    ["ماذا يجب على الخبير فعله؟", ["تغيير النموذج", "الحفاظ على الوضع", "زيادة الضرائب", "إزالة القوانين"], 0, "المدن يجب أن تغير النموذج."],
    ["من يتحدث بعد الخبير؟", ["مذيع", "جمهور", "سياسي", "طالب"], 0, "المذيع يطلب التأكيد."],
    ["ما هي الكلمة المفتاحية التي يستخدمها الخبير؟", ["ضرورية", "اختيارية", "زائدة", "صعبة"], 0, "الخبير يستخدم كلمة ضرورية."],
  ],
  writingTitle: "مقالة عن الاستدامة",
  writingScenario: "اكتب مقالة (120-150 كلمة) عن إيجابيات وسلبيات المدن المستدامة.",
  bulletPoints: ["فوائد بيئية", "سلبيات اقتصادية", "حلول ممكنة", "خاتمة"],
  minWords: 120,
  maxWords: 150,
  sampleModelAnswer:
    "المدن المستدامة (المدن الصديقة للبيئة) تقدم العديد من الفوائد البيئية مثل تقليل التلوث الهوائي والضوضائي وتحسين جودة الهواء والمياه. وتقلل الممرات الدرجية من الاعتماد على السيارات وتخفض الانبعاثات الكربونية. ومع ذلك، يخشى التجار من انخفاض حركة الزبائن بسبب القيود على دخول السيارات للمدينة. يكمن الحل في إيجاد توازن بين حماية البيئة والنمو الاقتصادي، بحيث يتم تطوير المدينة بشكل مستدام دون الإضرار بالاقتصاد. وضمان مستقبل أفضل لجميع المواطنين والسكان، لضمان جودة حياة أعلى. ويشار إلى أن زيادة المساحات الخضراء والأرصفة تشجع على المشي واستخدام النقل العام الصديق للبيئة، مما يقلل الازدحام المروري. ومن الضروري إشراك جميع الأطراف المعنية (الحكومة، الشركات، المواطنين) في عملية صنع القرار، لضمان أن تلبي المدينة احتياجات الجميع. وهذا النهج سيضمن تنمية مستدامة للأجيال القادمة، مع الحفاظ على التوازن بين الاعتبارات البيئية والنمو الاقتصادي والاجتماعي. ويجب على جميع الأطراف المعنية المشاركة الفعالة في تخطيط المدينة المستقبلية.",
  part1Title: "Part 1: التخطيط المشترك — مشروع بلدي",
  part1Scenario: "أنت وشريكك تتناقشان حول مشروع تجديد حضري. اتفقا على النقاط الرئيسية.",
  discussionPoints: ["أهداف المشروع", "الميزانية المقدرة", "الجداول الزمنية", "مشاركة السكان"],
  part2Title: "Part 2: تقديم موضوع — مستقبل المدن",
  part2Topic: "مستقبل المدن",
  slidesOrPrompts: ["المشاكل الحالية", "الحلول التقنية", "دور السكان", "توقعات 10 سنوات"],
  usefulPhrases: ["من الضروري", "بالإضافة", "ومع ذلك", "في الختام"],
};


const BANK: Record<string, Partial<Record<MockExamLevel, RawPaper>>> = {
  de: DE,
  fr: FR,
  es: ES,
  it: { A1: IT_A1, A2: IT_A2, B2: IT_B2 },
  pt: { A1: PT_A1, A2: PT_A2, B2: PT_B2 },
  ja: { A1: JA_A1, A2: JA_A2, B2: JA_B2 },
  ar: { A1: AR_A1, A2: AR_A2, B2: AR_B2 },
};



export const MOCK_EXAM_LANGUAGES = ["de", "fr", "es", "it", "pt", "ja", "ar"] as const;

export function normalizeMockLevel(value: string | null | undefined): MockExamLevel {
  const upper = (value ?? "B1").toUpperCase();
  if (upper === "A1" || upper === "A2" || upper === "B1" || upper === "B2") return upper;
  if (upper === "C1" || upper === "C2") return "B2";
  return "B1";
}

export function resolveExamBoard(languageCode: string, boardValue: string | null | undefined): ExamBoardConfig {
  const config = getTargetLanguageConfig(languageCode);
  const found = config.exams.find((exam) => exam.value === boardValue);
  if (found) return found;
  return config.exams[0] ?? { value: boardValue || "cefr", label: (boardValue || "CEFR").toUpperCase(), levels: ["A1", "A2", "B1", "B2"] };
}

function toQuestions(items: RQ[], prefix: string): MockExamQuestion[] {
  return items.map(([question, options, correctIndex, explanation], index) => ({
    id: `${prefix}${index + 1}`,
    question,
    options,
    correctIndex,
    explanation,
  }));
}

function toBlanks(items: RB[]): MockExamBlank[] {
  return items.map(([options, correctIndex, explanation], index) => ({
    blankNumber: index + 1,
    options,
    correctIndex,
    explanation,
  }));
}

export function getFallbackMockExam(languageCode: string, boardValue: string | null | undefined, levelValue: string | null | undefined): MockExamPaper | null {
  const code = BANK[languageCode] ? languageCode : "de";
  const level = normalizeMockLevel(levelValue);
  const raw = BANK[code]?.[level];
  if (!raw) return null;
  const board = resolveExamBoard(code, boardValue);
  const timing = SPEAK[level];
  return {
    id: `mock-${code}-${board.value}-${level}`,
    languageCode: code,
    examBoard: board.label,
    level,
    title: `${board.label} ${level} Mock Exam`,
    durationMinutes: DURATION[level],
    sections: {
      reading: {
        passageTitle: raw.passageTitle,
        passageText: raw.passageText,
        questions: toQuestions(raw.readingQuestions, "r"),
        gapFill: {
          title: raw.gapTitle,
          textWithBlanks: raw.gapText,
          blanks: toBlanks(raw.blanks),
        },
      },
      listening: {
        audioTitle: raw.audioTitle,
        transcript: raw.transcript,
        maxPlays: 2,
        questions: toQuestions(raw.listeningQuestions, "l"),
      },
      writing: {
        taskTitle: raw.writingTitle,
        scenario: raw.writingScenario,
        bulletPoints: raw.bulletPoints,
        minWords: raw.minWords,
        maxWords: raw.maxWords,
        sampleModelAnswer: raw.sampleModelAnswer,
      },
      speaking: {
        part1: {
          title: raw.part1Title,
          scenario: raw.part1Scenario,
          discussionPoints: raw.discussionPoints,
          prepSeconds: timing.prep1,
          speakSeconds: timing.speak1,
        },
        part2: {
          title: raw.part2Title,
          topic: raw.part2Topic,
          slidesOrPrompts: raw.slidesOrPrompts,
          prepSeconds: timing.prep2,
          speakSeconds: timing.speak2,
        },
        usefulPhrases: raw.usefulPhrases,
      },
    },
  };
}

/** Speaking exam room for the standalone /sprechen page (no generated paper needed). */
export function getFallbackSpeaking(
  languageCode: string,
  levelValue: string | null | undefined,
): MockExamPaper["sections"]["speaking"] {
  const config = getTargetLanguageConfig(languageCode);
  const board = config.exams[0]?.value ?? "cefr";
  // Fall back to German for languages without mock exam content
  const exam = getFallbackMockExam(languageCode, board, levelValue) || getFallbackMockExam("de", board, levelValue);
  if (!exam) return null as any;
  return exam.sections.speaking;
}
