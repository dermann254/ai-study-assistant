export interface VisualGrammarItem {
  icon: string;
  term: string;
  article?: string;
  translation: string;
  exampleSentence: string;
  exampleTranslation: string;
}

export interface VisualGrammarColumn {
  badge: string;
  ruleHint: string;
  bgColor: string;
  items: VisualGrammarItem[];
}

export interface VisualGrammarCard {
  id: string;
  languageCode: string;
  level: string;
  title: string;
  subtitle: string;
  leftColumn: VisualGrammarColumn;
  rightColumn: VisualGrammarColumn;
  drillPrompt?: string;
  drillLeft?: string;
  drillRight?: string;
  drillAnswer?: "left" | "right";
}

export const VISUAL_GRAMMAR_PACK: Record<string, VisualGrammarCard[]> = {
  de: [
    {
      id: "de-aufmachen-zumachen",
      languageCode: "de",
      level: "A1–A2",
      title: "aufmachen / zumachen",
      subtitle: "Physical objects vs. electronics/power",
      leftColumn: {
        badge: "aufmachen / zumachen",
        ruleHint: "Physical objects you can touch",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🚪", term: "die Tür", translation: "the door", exampleSentence: "Kannst du die Tür aufmachen?", exampleTranslation: "Can you open the door?" },
          { icon: "🪟", term: "das Fenster", translation: "the window", exampleSentence: "Mach das Fenster zu!", exampleTranslation: "Close the window!" },
          { icon: "📖", term: "das Buch", translation: "the book", exampleSentence: "Sie macht das Buch auf und liest.", exampleTranslation: "She opens the book and reads." },
          { icon: "🍾", term: "die Flasche", translation: "the bottle", exampleSentence: "Er macht die Flasche auf.", exampleTranslation: "He opens the bottle." },
        ],
      },
      rightColumn: {
        badge: "anmachen / ausmachen",
        ruleHint: "Electronics, power, devices",
        bgColor: "#FEF9C3",
        items: [
          { icon: "💡", term: "die Lampe", translation: "the lamp", exampleSentence: "Mach die Lampe an!", exampleTranslation: "Turn on the lamp!" },
          { icon: "📺", term: "der Fernseher", translation: "the TV", exampleSentence: "Er macht den Fernseher aus.", exampleTranslation: "He turns off the TV." },
          { icon: "🎵", term: "die Musik", translation: "the music", exampleSentence: "Kannst du die Musik anmachen?", exampleTranslation: "Can you turn on the music?" },
          { icon: "🔥", term: "die Heizung", translation: "the heating", exampleSentence: "Wir machen die Heizung an.", exampleTranslation: "We turn on the heating." },
        ],
      },
      drillPrompt: "Turn on the lamp",
      drillLeft: "aufmachen",
      drillRight: "anmachen",
      drillAnswer: "right",
    },
    {
      id: "de-wissen-kennen",
      languageCode: "de",
      level: "A1–A2",
      title: "wissen vs. kennen",
      subtitle: "Facts & clauses vs. people & places",
      leftColumn: {
        badge: "wissen",
        ruleHint: "Facts, information, dass/ob clauses",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📚", term: "Fakten", translation: "facts", exampleSentence: "Ich weiß, dass das stimmt.", exampleTranslation: "I know that that's true." },
          { icon: "❓", term: "Information", translation: "information", exampleSentence: "Weißt du die Antwort?", exampleTranslation: "Do you know the answer?" },
          { icon: "🤔", term: "dass-Klausel", translation: "dass clause", exampleSentence: "Ich weiß nicht, ob er kommt.", exampleTranslation: "I don't know if he's coming." },
          { icon: "📊", term: "Daten", translation: "data", exampleSentence: "Sie weiß viel über Politik.", exampleTranslation: "She knows a lot about politics." },
        ],
      },
      rightColumn: {
        badge: "kennen",
        ruleHint: "People, cities, places",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "Personen", translation: "people", exampleSentence: "Ich kenne Maria gut.", exampleTranslation: "I know Maria well." },
          { icon: "🏙️", term: "Städte", translation: "cities", exampleSentence: "Kennst du Berlin?", exampleTranslation: "Do you know Berlin?" },
          { icon: "📍", term: "Orte", translation: "places", exampleSentence: "Er kennt das Restaurant.", exampleTranslation: "He knows the restaurant." },
          { icon: "📖", term: "Bücher/Filme", translation: "books/movies", exampleSentence: "Ich kenne den Film.", exampleTranslation: "I know the movie." },
        ],
      },
      drillPrompt: "I know Maria well",
      drillLeft: "wissen",
      drillRight: "kennen",
      drillAnswer: "right",
    },
    {
      id: "de-stellen-stehen",
      languageCode: "de",
      level: "A1–A2",
      title: "stellen / stehen vs. legen / liegen",
      subtitle: "Upright/vertical vs. flat/horizontal",
      leftColumn: {
        badge: "stellen / stehen",
        ruleHint: "Upright, vertical position",
        bgColor: "#DCFCE7",
        items: [
          { icon: "Standing", term: "stehen", translation: "to stand (state)", exampleSentence: "Die Lampe steht auf dem Tisch.", exampleTranslation: "The lamp stands on the table." },
          { icon: "⬆️", term: "stellen", translation: "to place upright", exampleSentence: "Stell die Vase auf den Tisch.", exampleTranslation: "Place the vase on the table." },
          { icon: "🧍", term: "Person", translation: "person", exampleSentence: "Er steht vor der Tür.", exampleTranslation: "He stands in front of the door." },
          { icon: "📦", term: "Flasche", translation: "bottle", exampleSentence: "Die Flasche steht im Kühlschrank.", exampleTranslation: "The bottle stands in the fridge." },
        ],
      },
      rightColumn: {
        badge: "legen / liegen",
        ruleHint: "Flat, horizontal position",
        bgColor: "#FEF9C3",
        items: [
          { icon: "Lying", term: "liegen", translation: "to lie (state)", exampleSentence: "Das Buch liegt auf dem Tisch.", exampleTranslation: "The book lies on the table." },
          { icon: "➡️", term: "legen", translation: "to lay flat", exampleSentence: "Leg das Buch auf den Tisch.", exampleTranslation: "Lay the book on the table." },
          { icon: "📄", term: "Papier", translation: "paper", exampleSentence: "Das Papier liegt auf dem Boden.", exampleTranslation: "The paper lies on the floor." },
          { icon: "🪑", term: "Kleidung", translation: "clothing", exampleSentence: "Die Kleidung liegt auf dem Bett.", exampleTranslation: "The clothing lies on the bed." },
        ],
      },
      drillPrompt: "Place the book on the table (flat)",
      drillLeft: "stellen",
      drillRight: "legen",
      drillAnswer: "right",
    },
    {
      id: "de-nach-zu",
      languageCode: "de",
      level: "A1–A2",
      title: "nach vs. zu",
      subtitle: "Countries/cities/home vs. people/appointments",
      leftColumn: {
        badge: "nach",
        ruleHint: "Countries, cities, home, direction",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🇩🇪", term: "Länder", translation: "countries", exampleSentence: "Ich fliege nach Deutschland.", exampleTranslation: "I fly to Germany." },
          { icon: "🏙️", term: "Städte", translation: "cities", exampleSentence: "Wir fahren nach Berlin.", exampleTranslation: "We drive to Berlin." },
          { icon: "🏠", term: "nach Hause", translation: "home", exampleSentence: "Ich gehe nach Hause.", exampleTranslation: "I go home." },
          { icon: "➡️", term: "Richtung", translation: "direction", exampleSentence: "Nach links, bitte.", exampleTranslation: "To the left, please." },
        ],
      },
      rightColumn: {
        badge: "zu",
        ruleHint: "People, appointments, local places",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "Personen", translation: "people", exampleSentence: "Ich gehe zu Anna.", exampleTranslation: "I go to Anna's." },
          { icon: "📅", term: "Termine", translation: "appointments", exampleSentence: "Ich gehe zum Arzt.", exampleTranslation: "I go to the doctor." },
          { icon: "🏪", term: "lokale Orte", translation: "local places", exampleSentence: "Ich gehe zum Supermarkt.", exampleTranslation: "I go to the supermarket." },
          { icon: "➡️", term: "Zweck", translation: "purpose", exampleSentence: "Ich gehe zu Fuß.", exampleTranslation: "I go on foot." },
        ],
      },
      drillPrompt: "I go to Anna's",
      drillLeft: "nach",
      drillRight: "zu",
      drillAnswer: "right",
    },
  ],
  fr: [
    {
      id: "fr-savoir-connaitre",
      languageCode: "fr",
      level: "A1–A2",
      title: "savoir vs. connaître",
      subtitle: "Facts & skills vs. people & places",
      leftColumn: {
        badge: "savoir",
        ruleHint: "Facts, skills, information",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📚", term: "faits", translation: "facts", exampleSentence: "Je sais que c'est vrai.", exampleTranslation: "I know that it's true." },
          { icon: "🎯", term: "compétences", translation: "skills", exampleSentence: "Je sais nager.", exampleTranslation: "I know how to swim." },
          { icon: "❓", term: "information", translation: "information", exampleSentence: "Tu sais la réponse ?", exampleTranslation: "Do you know the answer?" },
          { icon: "📊", term: "données", translation: "data", exampleSentence: "Elle sait beaucoup de choses.", exampleTranslation: "She knows many things." },
        ],
      },
      rightColumn: {
        badge: "connaître",
        ruleHint: "People, places, things",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "personnes", translation: "people", exampleSentence: "Je connais Marie.", exampleTranslation: "I know Marie." },
          { icon: "🏙️", term: "lieux", translation: "places", exampleSentence: "Tu connais Paris ?", exampleTranslation: "Do you know Paris?" },
          { icon: "📖", term: "livres/films", translation: "books/movies", exampleSentence: "Il connaît ce film.", exampleTranslation: "He knows this movie." },
          { icon: "🏠", term: "endroits", translation: "locations", exampleSentence: "Nous connaissons ce restaurant.", exampleTranslation: "We know this restaurant." },
        ],
      },
      drillPrompt: "I know how to swim",
      drillLeft: "savoir",
      drillRight: "connaître",
      drillAnswer: "left",
    },
    {
      id: "fr-cest-est",
      languageCode: "fr",
      level: "A1–A2",
      title: "c'est vs. il/elle est",
      subtitle: "General description vs. specific subject",
      leftColumn: {
        badge: "c'est",
        ruleHint: "General descriptions, professions, nationality",
        bgColor: "#DCFCE7",
        items: [
          { icon: "👤", term: "profession", translation: "profession", exampleSentence: "C'est un médecin.", exampleTranslation: "He's a doctor." },
          { icon: "🌍", term: "nationalité", translation: "nationality", exampleSentence: "C'est français.", exampleTranslation: "It's French." },
          { icon: "📦", term: "objet", translation: "object", exampleSentence: "C'est une table.", exampleTranslation: "It's a table." },
          { icon: "📅", term: "date", translation: "date", exampleSentence: "C'est lundi.", exampleTranslation: "It's Monday." },
        ],
      },
      rightColumn: {
        badge: "il/elle est",
        ruleHint: "Specific subject already mentioned",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "personne", translation: "person", exampleSentence: "Il est médecin.", exampleTranslation: "He is a doctor." },
          { icon: "😊", term: "état", translation: "state", exampleSentence: "Elle est fatiguée.", exampleTranslation: "She is tired." },
          { icon: "🎨", term: "couleur", translation: "color", exampleSentence: "Il est rouge.", exampleTranslation: "It is red." },
          { icon: "📏", term: "taille", translation: "size", exampleSentence: "Elle est grande.", exampleTranslation: "She is tall." },
        ],
      },
      drillPrompt: "He's a doctor (general)",
      drillLeft: "c'est",
      drillRight: "il/elle est",
      drillAnswer: "left",
    },
    {
      id: "fr-depuis-pendant",
      languageCode: "fr",
      level: "A2–B1",
      title: "depuis vs. pendant",
      subtitle: "Duration with present vs. past",
      leftColumn: {
        badge: "depuis",
        ruleHint: "Action still ongoing (present tense)",
        bgColor: "#DCFCE7",
        items: [
          { icon: "⏳", term: "durée en cours", translation: "ongoing duration", exampleSentence: "J'habite ici depuis 2 ans.", exampleTranslation: "I've been living here for 2 years." },
          { icon: "📅", term: "depuis + présent", translation: "since + present", exampleSentence: "Je travaille depuis 8h.", exampleTranslation: "I've been working since 8." },
          { icon: "🔄", term: "action continue", translation: "continuing action", exampleSentence: "Il pleut depuis hier.", exampleTranslation: "It's been raining since yesterday." },
          { icon: "⏰", term: "depuis quand", translation: "since when", exampleSentence: "Depuis quand tu apprends le français ?", exampleTranslation: "Since when have you been learning French?" },
        ],
      },
      rightColumn: {
        badge: "pendant",
        ruleHint: "Completed duration (past tense)",
        bgColor: "#FEF9C3",
        items: [
          { icon: "✅", term: "durée terminée", translation: "completed duration", exampleSentence: "J'ai travaillé pendant 2 heures.", exampleTranslation: "I worked for 2 hours." },
          { icon: "🎬", term: "événement fini", translation: "finished event", exampleSentence: "Le film a duré pendant 2 heures.", exampleTranslation: "The movie lasted 2 hours." },
          { icon: "📦", term: "durée fixe", translation: "fixed duration", exampleSentence: "Il a dormi pendant 8 heures.", exampleTranslation: "He slept for 8 hours." },
          { icon: "🏁", term: "action achevée", translation: "completed action", exampleSentence: "Elle a étudié pendant un an.", exampleTranslation: "She studied for a year." },
        ],
      },
      drillPrompt: "I've been living here for 2 years (still living)",
      drillLeft: "depuis",
      drillRight: "pendant",
      drillAnswer: "left",
    },
  ],
  es: [
    {
      id: "es-ser-estar",
      languageCode: "es",
      level: "A1–A2",
      title: "ser vs. estar",
      subtitle: "Permanent vs. temporary states",
      leftColumn: {
        badge: "ser",
        ruleHint: "Permanent characteristics, identity",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🆔", term: "identidad", translation: "identity", exampleSentence: "Soy María.", exampleTranslation: "I am María." },
          { icon: "🌍", term: "origen", translation: "origin", exampleSentence: "Ella es de México.", exampleTranslation: "She is from Mexico." },
          { icon: "💼", term: "profesión", translation: "profession", exampleSentence: "Él es médico.", exampleTranslation: "He is a doctor." },
          { icon: "📅", term: "hora/fecha", translation: "time/date", exampleSentence: "Son las tres.", exampleTranslation: "It's three o'clock." },
        ],
      },
      rightColumn: {
        badge: "estar",
        ruleHint: "Temporary states, locations",
        bgColor: "#FEF9C3",
        items: [
          { icon: "😊", term: "estado", translation: "state", exampleSentence: "Estoy cansado.", exampleTranslation: "I am tired." },
          { icon: "📍", term: "ubicación", translation: "location", exampleSentence: "Estoy en casa.", exampleTranslation: "I am at home." },
          { icon: "🌤️", term: "clima", translation: "weather", exampleSentence: "Está lloviendo.", exampleTranslation: "It is raining." },
          { icon: "🔄", term: "acción en curso", translation: "ongoing action", exampleSentence: "Estoy estudiando.", exampleTranslation: "I am studying." },
        ],
      },
      drillPrompt: "I am tired (right now)",
      drillLeft: "ser",
      drillRight: "estar",
      drillAnswer: "right",
    },
    {
      id: "es-por-para",
      languageCode: "es",
      level: "A2–B1",
      title: "por vs. para",
      subtitle: "Cause/reason vs. purpose/destination",
      leftColumn: {
        badge: "por",
        ruleHint: "Cause, duration, exchange, movement",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🤔", term: "causa", translation: "cause", exampleSentence: "Lo hice por ti.", exampleTranslation: "I did it for you." },
          { icon: "⏳", term: "duración", translation: "duration", exampleSentence: "Estuve allí por 2 horas.", exampleTranslation: "I was there for 2 hours." },
          { icon: "🔄", term: "intercambio", translation: "exchange", exampleSentence: "Pagó 10 euros por el libro.", exampleTranslation: "He paid 10 euros for the book." },
          { icon: "🚶", term: "movimiento", translation: "movement", exampleSentence: "Caminamos por el parque.", exampleTranslation: "We walked through the park." },
        ],
      },
      rightColumn: {
        badge: "para",
        ruleHint: "Purpose, destination, deadline",
        bgColor: "#FEF9C3",
        items: [
          { icon: "🎯", term: "propósito", translation: "purpose", exampleSentence: "Estudio para aprender.", exampleTranslation: "I study to learn." },
          { icon: "🏁", term: "destino", translation: "destination", exampleSentence: "Salgo para Madrid.", exampleTranslation: "I leave for Madrid." },
          { icon: "📅", term: "plazo", translation: "deadline", exampleSentence: "Es para mañana.", exampleTranslation: "It's for tomorrow." },
          { icon: "👤", term: "destinatario", translation: "recipient", exampleSentence: "Este regalo es para ti.", exampleTranslation: "This gift is for you." },
        ],
      },
      drillPrompt: "I study to learn Spanish",
      drillLeft: "por",
      drillRight: "para",
      drillAnswer: "right",
    },
    {
      id: "es-saber-conocer",
      languageCode: "es",
      level: "A1–A2",
      title: "saber vs. conocer",
      subtitle: "Facts & skills vs. people & places",
      leftColumn: {
        badge: "saber",
        ruleHint: "Facts, skills, information",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📚", term: "hechos", translation: "facts", exampleSentence: "Sé que es verdad.", exampleTranslation: "I know that it's true." },
          { icon: "🎯", term: "habilidades", translation: "skills", exampleSentence: "Sé nadar.", exampleTranslation: "I know how to swim." },
          { icon: "❓", term: "información", translation: "information", exampleSentence: "¿Sabes la respuesta?", exampleTranslation: "Do you know the answer?" },
          { icon: "📊", term: "datos", translation: "data", exampleSentence: "Ella sabe mucho.", exampleTranslation: "She knows a lot." },
        ],
      },
      rightColumn: {
        badge: "conocer",
        ruleHint: "People, places, things",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "personas", translation: "people", exampleSentence: "Conozco a María.", exampleTranslation: "I know María." },
          { icon: "🏙️", term: "lugares", translation: "places", exampleSentence: "¿Conoces Madrid?", exampleTranslation: "Do you know Madrid?" },
          { icon: "📖", term: "libros/películas", translation: "books/movies", exampleSentence: "Conozco esa película.", exampleTranslation: "I know that movie." },
          { icon: "🏠", term: "sitios", translation: "sites", exampleSentence: "Conocemos este restaurante.", exampleTranslation: "We know this restaurant." },
        ],
      },
      drillPrompt: "I know how to swim",
      drillLeft: "saber",
      drillRight: "conocer",
      drillAnswer: "left",
    },
  ],
  it: [
    {
      id: "it-sapere-conoscere",
      languageCode: "it",
      level: "A1–A2",
      title: "sapere vs. conoscere",
      subtitle: "Facts & skills vs. people & places",
      leftColumn: {
        badge: "sapere",
        ruleHint: "Facts, skills, information",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📚", term: "fatti", translation: "facts", exampleSentence: "So che è vero.", exampleTranslation: "I know that it's true." },
          { icon: "🎯", term: "abilità", translation: "skills", exampleSentence: "So nuotare.", exampleTranslation: "I know how to swim." },
          { icon: "❓", term: "informazione", translation: "information", exampleSentence: "Sai la risposta?", exampleTranslation: "Do you know the answer?" },
          { icon: "📊", term: "dati", translation: "data", exampleSentence: "Lei sa molte cose.", exampleTranslation: "She knows many things." },
        ],
      },
      rightColumn: {
        badge: "conoscere",
        ruleHint: "People, places, things",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👤", term: "persone", translation: "people", exampleSentence: "Conosco Maria.", exampleTranslation: "I know Maria." },
          { icon: "🏙️", term: "luoghi", translation: "places", exampleSentence: "Conosci Roma?", exampleTranslation: "Do you know Rome?" },
          { icon: "📖", term: "libri/film", translation: "books/movies", exampleSentence: "Conosco quel film.", exampleTranslation: "I know that movie." },
          { icon: "🏠", term: "posti", translation: "places", exampleSentence: "Conosciamo questo ristorante.", exampleTranslation: "We know this restaurant." },
        ],
      },
      drillPrompt: "I know how to swim",
      drillLeft: "sapere",
      drillRight: "conoscere",
      drillAnswer: "left",
    },
    {
      id: "it-essere-avere",
      languageCode: "it",
      level: "A1–A2",
      title: "essere vs. avere (Passato Prossimo)",
      subtitle: "Auxiliary verbs in compound past",
      leftColumn: {
        badge: "essere",
        ruleHint: "Movement, change of state, reflexive",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🚶", term: "movimento", translation: "movement", exampleSentence: "Sono andato a casa.", exampleTranslation: "I went home." },
          { icon: "🔄", term: "cambiamento", translation: "change", exampleSentence: "È diventato medico.", exampleTranslation: "He became a doctor." },
          { icon: "🪞", term: "riflessivo", translation: "reflexive", exampleSentence: "Mi sono svegliato.", exampleTranslation: "I woke up." },
          { icon: "🌅", term: "stato", translation: "state", exampleSentence: "Sono rimasto a casa.", exampleTranslation: "I stayed at home." },
        ],
      },
      rightColumn: {
        badge: "avere",
        ruleHint: "Transitive verbs, most actions",
        bgColor: "#FEF9C3",
        items: [
          { icon: "📖", term: "transitivo", translation: "transitive", exampleSentence: "Ho mangiato una pizza.", exampleTranslation: "I ate a pizza." },
          { icon: "💼", term: "azione", translation: "action", exampleSentence: "Ho lavorato molto.", exampleTranslation: "I worked a lot." },
          { icon: "🎬", term: "evento", translation: "event", exampleSentence: "Ho visto un film.", exampleTranslation: "I saw a movie." },
          { icon: "🗣️", term: "comunicazione", translation: "communication", exampleSentence: "Ho parlato con Maria.", exampleTranslation: "I spoke with Maria." },
        ],
      },
      drillPrompt: "I went home (movement)",
      drillLeft: "essere",
      drillRight: "avere",
      drillAnswer: "left",
    },
    {
      id: "it-ci-ne",
      languageCode: "it",
      level: "A2–B1",
      title: "ci vs. ne",
      subtitle: "There/here vs. of it/them",
      leftColumn: {
        badge: "ci",
        ruleHint: "There, here, about it",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📍", term: "lì", translation: "there", exampleSentence: "Ci vado domani.", exampleTranslation: "I'm going there tomorrow." },
          { icon: "🏠", term: "qui", translation: "here", exampleSentence: "Ci sono molte persone.", exampleTranslation: "There are many people here." },
          { icon: "🤔", term: "ci + pensare", translation: "think about it", exampleSentence: "Ci penso.", exampleTranslation: "I'll think about it." },
          { icon: "💬", term: "ci + volere", translation: "want it", exampleSentence: "Ci voglio andare.", exampleTranslation: "I want to go there." },
        ],
      },
      rightColumn: {
        badge: "ne",
        ruleHint: "Of it/them, some, any",
        bgColor: "#FEF9C3",
        items: [
          { icon: "📦", term: "di + cosa", translation: "of it/thing", exampleSentence: "Ne voglio due.", exampleTranslation: "I want two (of them)." },
          { icon: "🗣️", term: "ne + parlare", translation: "talk about it", exampleSentence: "Ne parliamo dopo.", exampleTranslation: "We'll talk about it later." },
          { icon: "✅", term: "ne + avere", translation: "have some", exampleSentence: "Ne ho bisogno.", exampleTranslation: "I need some (of it)." },
          { icon: "🔄", term: "ne + uscire", translation: "come out of", exampleSentence: "Ne esco.", exampleTranslation: "I'm coming out of it." },
        ],
      },
      drillPrompt: "I want two (of them)",
      drillLeft: "ci",
      drillRight: "ne",
      drillAnswer: "right",
    },
  ],
  pt: [
    {
      id: "pt-ser-estar-ficar",
      languageCode: "pt",
      level: "A1–A2",
      title: "ser vs. estar vs. ficar",
      subtitle: "Permanent vs. temporary vs. location/result",
      leftColumn: {
        badge: "ser",
        ruleHint: "Permanent characteristics, identity",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🆔", term: "identidade", translation: "identity", exampleSentence: "Sou Maria.", exampleTranslation: "I am Maria." },
          { icon: "🌍", term: "origem", translation: "origin", exampleSentence: "Ela é do Brasil.", exampleTranslation: "She is from Brazil." },
          { icon: "💼", term: "profissão", translation: "profession", exampleSentence: "Ele é médico.", exampleTranslation: "He is a doctor." },
          { icon: "📅", term: "hora/data", translation: "time/date", exampleSentence: "São três horas.", exampleTranslation: "It's three o'clock." },
        ],
      },
      rightColumn: {
        badge: "estar / ficar",
        ruleHint: "Temporary states, locations, results",
        bgColor: "#FEF9C3",
        items: [
          { icon: "😊", term: "estado", translation: "state", exampleSentence: "Estou cansado.", exampleTranslation: "I am tired." },
          { icon: "📍", term: "localização", translation: "location", exampleSentence: "Estou em casa.", exampleTranslation: "I am at home." },
          { icon: "🔄", term: "resultado", translation: "result", exampleSentence: "Ficou vermelho.", exampleTranslation: "It turned red." },
          { icon: "🌤️", term: "clima", translation: "weather", exampleSentence: "Está chovendo.", exampleTranslation: "It is raining." },
        ],
      },
      drillPrompt: "I am tired (right now)",
      drillLeft: "ser",
      drillRight: "estar",
      drillAnswer: "right",
    },
    {
      id: "pt-por-para",
      languageCode: "pt",
      level: "A2–B1",
      title: "por vs. para",
      subtitle: "Cause/reason vs. purpose/destination",
      leftColumn: {
        badge: "por",
        ruleHint: "Cause, duration, exchange, movement",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🤔", term: "causa", translation: "cause", exampleSentence: "Fiz por você.", exampleTranslation: "I did it for you." },
          { icon: "⏳", term: "duração", translation: "duration", exampleSentence: "Fiquei lá por 2 horas.", exampleTranslation: "I stayed there for 2 hours." },
          { icon: "🔄", term: "troca", translation: "exchange", exampleSentence: "Paguei 10 reais por o livro.", exampleTranslation: "I paid 10 reais for the book." },
          { icon: "🚶", term: "movimento", translation: "movement", exampleSentence: "Caminhamos por o parque.", exampleTranslation: "We walked through the park." },
        ],
      },
      rightColumn: {
        badge: "para",
        ruleHint: "Purpose, destination, deadline",
        bgColor: "#FEF9C3",
        items: [
          { icon: "🎯", term: "propósito", translation: "purpose", exampleSentence: "Estudo para aprender.", exampleTranslation: "I study to learn." },
          { icon: "🏁", term: "destino", translation: "destination", exampleSentence: "Saio para São Paulo.", exampleTranslation: "I leave for São Paulo." },
          { icon: "📅", term: "prazo", translation: "deadline", exampleSentence: "É para amanhã.", exampleTranslation: "It's for tomorrow." },
          { icon: "👤", term: "destinatário", translation: "recipient", exampleSentence: "Este presente é para você.", exampleTranslation: "This gift is for you." },
        ],
      },
      drillPrompt: "I study to learn Portuguese",
      drillLeft: "por",
      drillRight: "para",
      drillAnswer: "right",
    },
    {
      id: "pt-trazer-levar",
      languageCode: "pt",
      level: "A1–A2",
      title: "trazer vs. levar",
      subtitle: "Bringing to speaker vs. taking away",
      leftColumn: {
        badge: "trazer",
        ruleHint: "Bringing to the speaker's location",
        bgColor: "#DCFCE7",
        items: [
          { icon: "➡️", term: "para cá", translation: "to here", exampleSentence: "Traga o livro para cá.", exampleTranslation: "Bring the book here." },
          { icon: "🏠", term: "para o falante", translation: "to speaker", exampleSentence: "Traga comida para a festa.", exampleTranslation: "Bring food to the party." },
          { icon: "📦", term: "movimento para cá", translation: "movement here", exampleSentence: "Trago as flores.", exampleTranslation: "I'm bringing the flowers." },
          { icon: "🤝", term: "entregar", translation: "deliver", exampleSentence: "Traga o documento.", exampleTranslation: "Bring the document." },
        ],
      },
      rightColumn: {
        badge: "levar",
        ruleHint: "Taking away from speaker's location",
        bgColor: "#FEF9C3",
        items: [
          { icon: "➡️", term: "para lá", translation: "to there", exampleSentence: "Leve o livro para lá.", exampleTranslation: "Take the book there." },
          { icon: "🚶", term: "para longe", translation: "away", exampleSentence: "Levo as crianças para escola.", exampleTranslation: "I take the children to school." },
          { icon: "📦", term: "movimento para lá", translation: "movement away", exampleSentence: "Levo as malas.", exampleTranslation: "I'm taking the bags." },
          { icon: "🚚", term: "transportar", translation: "transport", exampleSentence: "Leve isso para casa.", exampleTranslation: "Take this home." },
        ],
      },
      drillPrompt: "Bring the book here",
      drillLeft: "trazer",
      drillRight: "levar",
      drillAnswer: "left",
    },
  ],
  ja: [
    {
      id: "ja-wa-ga",
      languageCode: "ja",
      level: "A1–A2",
      title: "は (wa) vs. が (ga)",
      subtitle: "Topic marker vs. subject marker",
      leftColumn: {
        badge: "は (wa)",
        ruleHint: "Topic, contrast, known information",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📌", term: "トピック", translation: "topic", exampleSentence: "私は学生です。", exampleTranslation: "I am a student." },
          { icon: "🔄", term: "対比", translation: "contrast", exampleSentence: "肉は食べますが、魚は食べません。", exampleTranslation: "I eat meat, but I don't eat fish." },
          { icon: "💬", term: "既知情報", translation: "known info", exampleSentence: "その本は面白いです。", exampleTranslation: "That book is interesting." },
          { icon: "❓", term: "質問に答える", translation: "answer question", exampleSentence: "誰が？ → 私は。", exampleTranslation: "Who? → Me." },
        ],
      },
      rightColumn: {
        badge: "が (ga)",
        ruleHint: "Subject, new information, emphasis",
        bgColor: "#FEF9C3",
        items: [
          { icon: "🆕", term: "新情報", translation: "new info", exampleSentence: "猫がいます。", exampleTranslation: "There is a cat." },
          { icon: "👤", term: "主語", translation: "subject", exampleSentence: "誰が来ましたか。", exampleTranslation: "Who came?" },
          { icon: "⭐", term: "強調", translation: "emphasis", exampleSentence: "私がやります。", exampleTranslation: "I will do it." },
          { icon: "🔍", term: "疑問詞", translation: "question word", exampleSentence: "何が好きですか。", exampleTranslation: "What do you like?" },
        ],
      },
      drillPrompt: "There is a cat (new information)",
      drillLeft: "は (wa)",
      drillRight: "が (ga)",
      drillAnswer: "right",
    },
    {
      id: "ja-ni-de",
      languageCode: "ja",
      level: "A1–A2",
      title: "に (ni) vs. で (de)",
      subtitle: "Location of existence vs. location of action",
      leftColumn: {
        badge: "に (ni)",
        ruleHint: "Location of existence, time, direction",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📍", term: "存在場所", translation: "location of existence", exampleSentence: "本が机の上にあります。", exampleTranslation: "The book is on the desk." },
          { icon: "⏰", term: "時間", translation: "time", exampleSentence: "7時に起きます。", exampleTranslation: "I wake up at 7." },
          { icon: "➡️", term: "方向", translation: "direction", exampleSentence: "学校に行きます。", exampleTranslation: "I go to school." },
          { icon: "🎯", term: "目的", translation: "purpose", exampleSentence: "勉強に来ました。", exampleTranslation: "I came to study." },
        ],
      },
      rightColumn: {
        badge: "で (de)",
        ruleHint: "Location of action, means, method",
        bgColor: "#FEF9C3",
        items: [
          { icon: "🏃", term: "動作場所", translation: "location of action", exampleSentence: "公園で遊びます。", exampleTranslation: "I play in the park." },
          { icon: "🔧", term: "手段", translation: "means", exampleSentence: "バスで行きます。", exampleTranslation: "I go by bus." },
          { icon: "🗣️", term: "方法", translation: "method", exampleSentence: "日本語で話します。", exampleTranslation: "I speak in Japanese." },
          { icon: "👥", term: "参加者", translation: "participants", exampleSentence: "友達で遊ぶ。", exampleTranslation: "I play with friends." },
        ],
      },
      drillPrompt: "I play in the park (action location)",
      drillLeft: "に (ni)",
      drillRight: "で (de)",
      drillAnswer: "right",
    },
    {
      id: "ja-ageru-kureru-morau",
      languageCode: "ja",
      level: "A2–B1",
      title: "あげる vs. くれる vs. もらう",
      subtitle: "Giving and receiving perspective",
      leftColumn: {
        badge: "あげる / くれる",
        ruleHint: "Giving (speaker's perspective)",
        bgColor: "#DCFCE7",
        items: [
          { icon: "🎁", term: "あげる", translation: "give (to other)", exampleSentence: "彼に本をあげました。", exampleTranslation: "I gave him a book." },
          { icon: "🤝", term: "くれる", translation: "give (to me)", exampleSentence: "彼が私に本をくれました。", exampleTranslation: "He gave me a book." },
          { icon: "👤", term: "主語: 私", translation: "subject: me", exampleSentence: "私は彼にあげました。", exampleTranslation: "I gave it to him." },
          { icon: "👤", term: "主語: 他", translation: "subject: other", exampleSentence: "彼は私にくれました。", exampleTranslation: "He gave it to me." },
        ],
      },
      rightColumn: {
        badge: "もらう",
        ruleHint: "Receiving (receiver's perspective)",
        bgColor: "#FEF9C3",
        items: [
          { icon: "📥", term: "もらう", translation: "receive", exampleSentence: "彼から本をもらいました。", exampleTranslation: "I received a book from him." },
          { icon: "🙏", term: "もらう", translation: "get", exampleSentence: "先生に教えてもらいました。", exampleTranslation: "I was taught by the teacher." },
          { icon: "👤", term: "主語: 受け取り手", translation: "subject: receiver", exampleSentence: "私は彼からもらいました。", exampleTranslation: "I received from him." },
          { icon: "🔄", term: "受動", translation: "passive", exampleSentence: "友達に手伝ってもらいました。", exampleTranslation: "I got help from my friend." },
        ],
      },
      drillPrompt: "He gave me a book",
      drillLeft: "あげる",
      drillRight: "もらう",
      drillAnswer: "left",
    },
  ],
  ar: [
    {
      id: "ar-sun-moon",
      languageCode: "ar",
      level: "A1–A2",
      title: "اللام الشمسية vs. اللام القمرية",
      subtitle: "Sun letters vs. Moon letters",
      leftColumn: {
        badge: "اللام الشمسية",
        ruleHint: "Sun letters: ل is silent, next letter doubled",
        bgColor: "#DCFCE7",
        items: [
          { icon: "☀️", term: "ت ث د ذ ر ز س ش ص ض ط ظ ل ن", translation: "sun letters", exampleSentence: "الشَّمسُ مشرقةٌ.", exampleTranslation: "The sun is shining." },
          { icon: "🔤", term: "الشَّمس", translation: "the sun", exampleSentence: "الشَّمسُ في السماء.", exampleTranslation: "The sun is in the sky." },
          { icon: "🔤", term: "الذَّهَب", translation: "the gold", exampleSentence: "الذَّهَبُ غالٍ.", exampleTranslation: "Gold is expensive." },
          { icon: "🔤", term: "النَّجم", translation: "the star", exampleSentence: "النَّجمُ يلمع.", exampleTranslation: "The star shines." },
        ],
      },
      rightColumn: {
        badge: "اللام القمرية",
        ruleHint: "Moon letters: ل is pronounced clearly",
        bgColor: "#FEF9C3",
        items: [
          { icon: "🌙", term: "ب ج ح خ ع غ ف ق ك م هـ و ي", translation: "moon letters", exampleSentence: "القَمَرُ جَميلٌ.", exampleTranslation: "The moon is beautiful." },
          { icon: "🔤", term: "القَمَر", translation: "the moon", exampleSentence: "القَمَرُ في السماء.", exampleTranslation: "The moon is in the sky." },
          { icon: "🔤", term: "البيت", translation: "the house", exampleSentence: "البيتُ كبيرٌ.", exampleTranslation: "The house is big." },
          { icon: "🔤", term: "الكتاب", translation: "the book", exampleSentence: "الكتابُ على الطاولة.", exampleTranslation: "The book is on the table." },
        ],
      },
      drillPrompt: "الشَّمس (sun) - which type?",
      drillLeft: "شمسية",
      drillRight: "قمرية",
      drillAnswer: "left",
    },
    {
      id: "ar-demonstratives",
      languageCode: "ar",
      level: "A1–A2",
      title: "هٰذَا / هٰذِهِ / هٰؤُلَاءِ",
      subtitle: "Demonstrative pronouns by gender & number",
      leftColumn: {
        badge: "هٰذَا / هٰذِهِ",
        ruleHint: "Singular masculine & feminine",
        bgColor: "#DCFCE7",
        items: [
          { icon: "👨", term: "هٰذَا", translation: "this (masc.)", exampleSentence: "هٰذَا كتابٌ.", exampleTranslation: "This is a book." },
          { icon: "👩", term: "هٰذِهِ", translation: "this (fem.)", exampleSentence: "هٰذِهِ سيارةٌ.", exampleTranslation: "This is a car." },
          { icon: "📍", term: "قريب", translation: "near", exampleSentence: "هٰذَا بيتٌ كبيرٌ.", exampleTranslation: "This is a big house." },
          { icon: "📖", term: "كتاب", translation: "book", exampleSentence: "هٰذِهِ مدرسةٌ.", exampleTranslation: "This is a school." },
        ],
      },
      rightColumn: {
        badge: "هٰؤُلَاءِ / هٰذَاكَ",
        ruleHint: "Plural & distant demonstratives",
        bgColor: "#FEF9C3",
        items: [
          { icon: "👥", term: "هٰؤُلَاءِ", translation: "these (pl.)", exampleSentence: "هٰؤُلَاءِ طلابٌ.", exampleTranslation: "These are students." },
          { icon: "📍", term: "بعيد", translation: "far (masc.)", exampleSentence: "ذٰلِكَ بيتٌ.", exampleTranslation: "That is a house." },
          { icon: "📍", term: "بعيدة", translation: "far (fem.)", exampleSentence: "تِلكَ سيارةٌ.", exampleTranslation: "That is a car." },
          { icon: "👥", term: "أولئك", translation: "those (pl.)", exampleSentence: "أولئك طلابٌ.", exampleTranslation: "Those are students." },
        ],
      },
      drillPrompt: "This is a book (masculine)",
      drillLeft: "هٰذَا",
      drillRight: "هٰذِهِ",
      drillAnswer: "left",
    },
    {
      id: "ar-prepositions",
      languageCode: "ar",
      level: "A1–A2",
      title: "فِي / إِلَى / عَلَى",
      subtitle: "In / to / on prepositions",
      leftColumn: {
        badge: "فِي / إِلَى",
        ruleHint: "In / to (location & direction)",
        bgColor: "#DCFCE7",
        items: [
          { icon: "📍", term: "فِي", translation: "in", exampleSentence: "الكتابُ فِي الحقيبة.", exampleTranslation: "The book is in the bag." },
          { icon: "➡️", term: "إِلَى", translation: "to", exampleSentence: "ذهبتُ إِلَى المدرسة.", exampleTranslation: "I went to school." },
          { icon: "🏠", term: "فِي", translation: "at (location)", exampleSentence: "هو فِي البيت.", exampleTranslation: "He is at home." },
          { icon: "📅", term: "إِلَى", translation: "until", exampleSentence: "من ٨ إِلَى ٩.", exampleTranslation: "From 8 to 9." },
        ],
      },
      rightColumn: {
        badge: "عَلَى / بَيْنَ",
        ruleHint: "On / between (surface & position)",
        bgColor: "#FEF9C3",
        items: [
          { icon: "⬆️", term: "عَلَى", translation: "on", exampleSentence: "الكتابُ عَلَى الطاولة.", exampleTranslation: "The book is on the table." },
          { icon: "↔️", term: "بَيْنَ", translation: "between", exampleSentence: "البيتُ بَيْنَ المدرسة والمسجد.", exampleTranslation: "The house is between the school and the mosque." },
          { icon: "📐", term: "عَلَى", translation: "upon", exampleSentence: "جلسَ عَلَى الكرسي.", exampleTranslation: "He sat on the chair." },
          { icon: "📍", term: "بَيْنَ", translation: "among", exampleSentence: "بَيْنَ الأصدقاء.", exampleTranslation: "Among friends." },
        ],
      },
      drillPrompt: "The book is on the table",
      drillLeft: "فِي",
      drillRight: "عَلَى",
      drillAnswer: "right",
    },
  ],
};

export function getVisualGrammarCards(languageCode: string): VisualGrammarCard[] {
  return VISUAL_GRAMMAR_PACK[languageCode] ?? [];
}

export function getVisualGrammarCardById(id: string): VisualGrammarCard | undefined {
  for (const lang of Object.keys(VISUAL_GRAMMAR_PACK)) {
    const found = VISUAL_GRAMMAR_PACK[lang].find((card) => card.id === id);
    if (found) return found;
  }
  return undefined;
}