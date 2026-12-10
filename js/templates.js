// Ready-made outlines for when there is little time. They work without internet and without an API key.
// Words in [square brackets] are there to be replaced.
import { normalizeDeck } from "./deck.js";

export const TEMPLATES = [
  {
    id: "activity",
    name: "Present an activity",
    nameEs: "Presentar una actividad",
    about: "Aims, how you present it, video, and how it grows. 8 slides.",
    slides: (t, title) => [
      { type: "title", title: title || t("[Name of the activity]", "[Nombre de la actividad]"), subtitle: t("[What it works on] · from [age]", "[Qué se trabaja] · a partir de [edad]"), footer: t("[Your name] · [date]", "[Tu nombre] · [fecha]"), pics: ["zig", "cups"],
        notes: t("Say who you are, what you will show and why you chose it.", "Di quién eres, qué vas a enseñar y por qué lo elegiste.") },
      { type: "highlight", title: t("Aims", "Objetivos"), color: "green", label: t("Direct aim", "Objetivo directo"), text: t("[What the child sets out to do]", "[Lo que el niño se propone hacer]"), label2: t("Indirect aims", "Objetivos indirectos"), chips: [t("[Coordination]", "[Coordinación]"), t("[Concentration]", "[Concentración]"), t("[Independence]", "[Independencia]")],
        notes: t("The direct aim is what the child sees. The indirect aims are what the child builds without noticing.", "El objetivo directo es lo que el niño ve. Los indirectos son lo que construye sin darse cuenta.") },
      { type: "steps", title: t("How I present it", "Cómo lo presento"), note: t("Materials: [list them]", "Materiales: [la lista]"),
        steps: [[t("Invite", "Invitar"), t("[Where the children sit]", "[Dónde se sientan]")], [t("Show", "Mostrar"), t("[What you do, slowly]", "[Qué haces, despacio]")], [t("Child tries", "Prueba"), t("[Who goes first]", "[Quién empieza]")], [t("Step back", "Retirarse"), t("[What you don't do]", "[Lo que no haces]")]].map(([h, x]) => ({ h, t: x })),
        notes: t("Describe each step as you would do it: few words, slow movements.", "Describe cada paso como lo harías: pocas palabras, movimientos lentos.") },
      { type: "media", title: title || t("[Name of the activity]", "[Nombre de la actividad]"), tag: t("Video", "Vídeo"), color: "green", label: t("Watch for:", "Fíjate en:"), points: [t("[First thing to notice]", "[Primera cosa a observar]"), t("[Second thing]", "[Segunda cosa]")],
        notes: t("Add your video in Edit, or delete this slide.", "Añade tu vídeo en Edit, o borra esta diapositiva.") },
      { type: "points", title: t("Points of interest", "Puntos de interés"), points: [t("[What draws the child in]", "[Lo que atrae al niño]"), t("[How the child sees the mistake]", "[Cómo ve el niño el error]"), t("[When it feels finished]", "[Cuándo siente que ha terminado]")], pic: "",
        notes: t("Explain how the material corrects the child, so you don't have to.", "Explica cómo el material corrige al niño, para que no tengas que hacerlo tú.") },
      { type: "two", title: t("How it grows", "Cómo crece"), left: { h: t("Following exercises", "Ejercicios siguientes"), color: "green", points: [t("[Make it a little harder]", "[Un poco más difícil]"), t("[Change the material]", "[Cambiar el material]")] }, right: { h: t("Games", "Juegos"), color: "orange", points: [t("[A game for a group]", "[Un juego en grupo]"), t("[A game in pairs]", "[Un juego en parejas]")] },
        notes: t("Each exercise changes only one thing, so there is always a new challenge.", "Cada ejercicio cambia una sola cosa, para que siempre haya un nuevo reto.") },
      { type: "highlight", title: t("What the child gains", "Lo que gana el niño"), color: "orange", label: t("In one sentence", "En una frase"), text: t("[The main thing you want people to remember]", "[Lo principal que quieres que recuerden]"), label2: "", chips: [],
        notes: t("Finish with this idea, then thank them.", "Termina con esta idea y da las gracias.") },
      { type: "end", title: t("Thank you", "Gracias"), subtitle: t("Questions?", "¿Preguntas?"), pics: ["zig", "cups"], notes: t("Invite questions.", "Invita a preguntar.") },
    ],
  },
  {
    id: "parents",
    name: "Parent meeting",
    nameEs: "Reunión de familias",
    about: "What you are working on and how families can help. 6 slides.",
    slides: (t, title) => [
      { type: "title", title: title || t("Welcome, families", "Bienvenidas, familias"), subtitle: t("[Class or group] · [date]", "[Clase o grupo] · [fecha]"), footer: "", pics: ["hoops", "basket"],
        notes: t("Welcome everyone and thank them for coming.", "Da la bienvenida y las gracias por venir.") },
      { type: "points", title: t("Today", "Hoy"), points: [t("What we are working on", "Qué estamos trabajando"), t("What it looks like in class", "Cómo se ve en clase"), t("How you can help at home", "Cómo ayudar en casa"), t("Your questions", "Vuestras preguntas")], pic: "",
        notes: t("Say how long the meeting will take.", "Di cuánto va a durar la reunión.") },
      { type: "highlight", title: t("What we are working on", "Qué estamos trabajando"), color: "green", label: t("This term", "Este trimestre"), text: t("[The main goal, in everyday words]", "[El objetivo principal, con palabras sencillas]"), label2: t("It helps with", "Ayuda a"), chips: [t("[Skill]", "[Habilidad]"), t("[Skill]", "[Habilidad]"), t("[Skill]", "[Habilidad]")],
        notes: t("Give one real example, without naming a child.", "Pon un ejemplo real, sin nombrar a ningún niño.") },
      { type: "media", title: t("In class", "En clase"), tag: "", color: "green", label: t("Look for:", "Observad:"), points: [t("[What the children do]", "[Qué hacen los niños]"), t("[What the adult does]", "[Qué hace el adulto]")],
        notes: t("Add a photo or video only if the families agreed to it. Otherwise delete this slide.", "Añade una foto o un vídeo solo si las familias lo han autorizado. Si no, borra esta diapositiva.") },
      { type: "two", title: t("School and home", "Escuela y casa"), left: { h: t("At school", "En la escuela"), color: "green", points: [t("[What we do]", "[Lo que hacemos]"), t("[How often]", "[Cada cuánto]")] }, right: { h: t("At home", "En casa"), color: "orange", points: [t("[An easy idea]", "[Una idea fácil]"), t("[Another idea]", "[Otra idea]")] },
        notes: t("Keep the home ideas simple, with things families already have.", "Que las ideas para casa sean sencillas, con cosas que las familias ya tienen.") },
      { type: "end", title: t("Thank you", "Gracias"), subtitle: t("Questions?", "¿Preguntas?"), pics: [], notes: t("Say how families can reach you.", "Di cómo pueden contactar contigo.") },
    ],
  },
  {
    id: "short",
    name: "Short talk",
    nameEs: "Charla corta",
    about: "One idea, three reasons and an example. 5 slides.",
    slides: (t, title) => [
      { type: "title", title: title || t("[Your topic]", "[Tu tema]"), subtitle: t("[One line about why it matters]", "[Por qué importa, en una línea]"), footer: t("[Your name]", "[Tu nombre]"), pics: [],
        notes: t("Start with a question or a short story.", "Empieza con una pregunta o una historia corta.") },
      { type: "highlight", title: t("The main idea", "La idea principal"), color: "green", label: t("Remember this", "Recuerda esto"), text: t("[Your idea in one sentence]", "[Tu idea en una frase]"), label2: "", chips: [],
        notes: t("Say it once, slowly, and pause.", "Dilo una vez, despacio, y haz una pausa.") },
      { type: "points", title: t("Three reasons", "Tres razones"), points: [t("[Reason one]", "[Primera razón]"), t("[Reason two]", "[Segunda razón]"), t("[Reason three]", "[Tercera razón]")], pic: "",
        notes: t("Give each reason about the same time.", "Dedica más o menos el mismo tiempo a cada razón.") },
      { type: "two", title: t("An example", "Un ejemplo"), left: { h: t("Before", "Antes"), color: "orange", points: [t("[What happened]", "[Qué pasaba]")] }, right: { h: t("After", "Después"), color: "green", points: [t("[What changed]", "[Qué cambió]")] },
        notes: t("Use something you saw yourself.", "Usa algo que hayas visto tú.") },
      { type: "end", title: t("Thank you", "Gracias"), subtitle: t("Questions?", "¿Preguntas?"), pics: [], notes: t("Repeat the main idea once.", "Repite la idea principal una vez.") },
    ],
  },
];

export function fromTemplate(id, lang, title) {
  const template = TEMPLATES.find(x => x.id === id);
  const t = (en, es) => (lang === "es" ? es : en);
  return normalizeDeck({ lang, title: title || t(template.name, template.nameEs), slides: template.slides(t, title) });
}
