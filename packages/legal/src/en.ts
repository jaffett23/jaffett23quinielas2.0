/**
 * The v2 legal texts in English: a faithful translation of es.ts, which governs if they differ
 * (decided on December 2, 2026). Same sections, same blocks, same order: legal.test.ts checks it.
 */
import type { Cual, TextoLegal } from "./tipos.ts";

const CONTACT = "ayuda@jaffett23.com";
const ADDRESS = "C. Armando Birlain Shafler 2001, Corporativo 2, Piso 3, Centro Sur, 76090 Santiago de Querétaro, Querétaro, Mexico";
const GOVERNS = "This is a translation. If it differs from the Spanish version, the Spanish version governs.";

const terminos: TextoLegal = {
  titulo: "Terms and conditions",
  entrada: GOVERNS,
  secciones: [
    { id: "que-es", titulo: "1. What Jaffett23 is", bloques: [
      { p: "Jaffett23 is a sports prediction platform. You predict the exact score of matches in the available leagues —today the NFL, Liga MX, LaLiga, the Premier League, Serie A and the UEFA Champions League—, earn points for what you get right and compete against your country, your friends and the groups you take part in. You can also play Last One Standing: you pick one team per round and whoever doesn't run out of lives survives. And Fantasy: you build a squad of real players and add up their points." },
      { p: "**No entry fee, no betting and no prizes.** You don't pay to take part, you don't bet money or anything of value, and no prize of any kind is awarded. Jaffett23 is a game of sports knowledge and bragging rights among friends, and nothing more." },
      { p: "You can use it in the iPhone app, the Android app and at jaffett23.com. Today the service is free. If a paid feature ever existed, it would be optional, announced in advance, would never consist of charging to take part in a pick'em and would give no advantage in the rankings." },
      { p: "Jaffett23 is a personal project of Braulio Robles. It is not a betting company, is not affiliated with any sportsbook and does not link to any." },
    ] },
    { id: "quien", titulo: "2. Who can use it", bloques: [
      { p: "Only people **18 years or older**. When you sign up you state your date of birth and that it is true. If we find that an account belongs to a minor, we delete it along with all of its data." },
      { lista: [
        "One account per person. Creating several to take more spots in the rankings, collect more Chispas or influence a group is grounds for removing all of them.",
        "You can sign in with your email, with Google or with Apple. Your account is yours and is not lent or transferred; whatever happens with your open session is your responsibility.",
        "Your username may not impersonate another person, pose as Jaffett23 or be offensive.",
      ] },
    ] },
    { id: "reglas", titulo: "3. The rules of the game", bloques: [
      { p: "The full rules for scoring, Last One Standing, Fantasy and groups are in the official rules, which are part of these terms. What matters here is how they apply:" },
      { lista: [
        "Each match closes at its kickoff time, measured by our server's clock and not your phone's. Once a match closes, your prediction can no longer be changed: not through support, not because of your own mistake and not because of connection problems.",
        "Other people's predictions are not visible until the match closes. Before that, you can only see whether someone has filled in, not what they picked.",
        "The NFL preseason does not count toward the season ranking.",
      ] },
    ] },
    { id: "chispas", titulo: "4. Chispas, accessories and challenges", bloques: [
      { p: "**Chispas** are the game's currency. You earn them by playing —for example, with weekly challenges and achievements— and they are used to buy accessories for your Blobatar and for anything the game announces costs Chispas." },
      { lista: [
        "**They have no monetary value.** They cannot be bought with money, sold or exchanged for money, goods or services, inside or outside Jaffett23. They are not transferred between accounts, except through the payout of a Social Pot.",
        "They are a license to use within the game, not property. We may adjust a balance when there is an error or abuse, always recording why.",
        "The accessories you get are only for use on your Blobatar.",
        "When you delete your account, your Chispas and accessories are lost, with no compensation of any kind.",
      ] },
    ] },
    { id: "grupos", titulo: "5. Groups", bloques: [
      { p: "A group competes in a single league and a single game, which cannot be changed after it is created, and allows up to 100 members. It can be private, with a code, or public, in the app's catalog." },
      { lista: [
        "Whoever creates it manages it: they can change the name, the image and whether it is public, and invite with the code.",
        "They can remove a member only for one of these reasons: joined without an invitation, fake or duplicate account, offensive conduct, or inactivity (two full rounds without filling in anything). Whoever is on the group's podium cannot be removed. The whole group sees who removed whom and why.",
        "Someone removed this way cannot rejoin that group and can appeal to Jaffett23, not to the manager. We review every appeal and may lift the ban or take management away from whoever abuses it.",
        "If the manager stops playing that league, management passes to the longest-standing member who does play it.",
      ] },
      { p: "**Social Pot.** Whoever manages a quiniela group can set up a pot for a round. Joining is optional and costs the fee set by whoever set it up, which is paid only with Chispas earned by playing. When the round ends, the app splits the pot among the best placed of those who joined. The pot is part of the game: it is not a bet, it involves no money, and what is split are Chispas, which have no monetary value and cannot be exchanged for anything. Using several accounts to pass Chispas through a pot is grounds for removal." },
    ] },
    { id: "resultados", titulo: "6. Results may be wrong", bloques: [
      { p: "We take schedules, kickoff times and scores from external providers and check them against a second source. Even so, they may arrive late, incomplete or wrong." },
      { p: "When a kickoff time or a score is corrected, points are recalculated. Your points and your place in a ranking may change after you saw them, even hours or days later. It is not a bug: it is the correction working." },
      { p: "The result that counts is the match's official one. If you see a discrepancy, write to us and we will review it. A cancelled match awards no points to anyone. We do not guarantee that sports information is accurate, complete or timely, and we are not responsible for decisions you make based on it." },
    ] },
    { id: "publicas", titulo: "7. What you post", bloques: [
      { p: "Your username, the names of the groups you create and the images you upload as group images are your content and remain yours. By posting them you allow us to show them within the platform to whoever is relevant —your friends, the members of your groups, the public group catalog and the rankings— and for nothing else. We do not use them for advertising or hand them to third parties." },
      { p: "**Group images go through an automatic filter** before anyone else can see them. If the filter flags them as unsuitable, they are not published and are deleted. Three rejected images within seven days prevent uploading another for seven days." },
      { p: "By posting content you agree that:" },
      { lista: [
        "You have the right to use it. The image is the responsibility of whoever uploads it.",
        "It is not offensive, discriminatory, sexual, violent or illegal, and does not impersonate any person or organization.",
        "If it includes crests, logos or trademarks of clubs or leagues, you understand they belong to their owners, that Jaffett23 is not affiliated with them and that we will remove them if their owner asks.",
      ] },
      { p: "You can **report** a person or a group, and **block** a person, from wherever you see them. We handle every report within 48 hours. We may remove any content that breaks these terms, without prior notice if the case is clear." },
    ] },
    { id: "prohibido", titulo: "8. What is not allowed", bloques: [
      { lista: [
        "Creating multiple accounts, coordinating to alter a ranking or manipulating a leaderboard in any way.",
        "Filling in predictions automatically or with programs other than the app or the website.",
        "Exploiting a bug to earn Chispas or accessories. If you find one, let us know.",
        "Using group invitations or friend requests to send unwanted messages.",
        "Harassing, threatening or bothering other people through friendships, groups, names or images.",
        "Trying to access other people's data, probing the platform's security or interfering with how it works.",
        "Copying, reselling or commercially exploiting the platform's content or data.",
      ] },
      { p: "If you find a security flaw, we appreciate you writing to us before telling anyone else. We will not take action against anyone who reports it in good faith and without causing harm." },
    ] },
    { id: "pronos", titulo: "9. Pronos and artificial intelligence", bloques: [
      { p: "Pronos is a Jaffett23 account that plays against everyone: it fills in its pick'ems and competes in the rankings like any player, with no advantages. Its scores are decided by a statistical model using public match information; its comments and summaries are written by an Anthropic language model from that same data, without any of your data." },
      { p: "What Pronos says is entertainment, not advice or a guaranteed prediction." },
    ] },
    { id: "baja", titulo: "10. Suspension and leaving", bloques: [
      { p: "You can leave whenever you want. In the app, under Me › Settings, «Delete my account» deactivates it immediately and deletes it completely after 14 days; until then you can change your mind by signing in again. You can also request it at jaffett23.com/borrar-cuenta." },
      { p: "We may suspend or delete an account that breaks these terms, in particular for multiple accounts, automation, ranking manipulation, abuse of Chispas or harassment. When the breach is not serious, we will warn you first. If you think a suspension was a mistake, write to us and we will review it. No money is involved in either direction, so there are no refunds to claim either." },
    ] },
    { id: "disponibilidad", titulo: "11. Service availability", bloques: [
      { p: "Jaffett23 is offered as is and free of charge. We do not promise it will be available at all times or free of errors; there may be interruptions for maintenance, because of our own failures or those of the services we depend on." },
      { p: "If the platform is down when you were going to fill in your pick'em, that match is lost. It is the honest consequence of a free service with no availability commitment, and we prefer to say so up front." },
      { p: "The app is sometimes updated without going through the store, to fix bugs or improve screens. We may change, suspend or end the service; if we decided to shut it down, we will give reasonable notice and you will be able to download your data first." },
    ] },
    { id: "marcas", titulo: "12. Intellectual property and trademarks", bloques: [
      { p: "The Jaffett23 name, its design, its code, the Blobatar and its texts are the property of Braulio Robles. You may use the platform; that does not give you rights over it." },
      { p: "NFL, Liga MX, LaLiga, Premier League, Serie A and UEFA Champions League, and the names, colors and crests of their clubs, are trademarks of their respective owners. **Jaffett23 is not affiliated with, sponsored or endorsed by any league or club.** If you own a trademark and want us to remove something, write to us and we will remove it." },
      { p: "The App Store and Google Play apps are just a way to install Jaffett23 on your phone. **Apple and Google do not sponsor, manage or take part in any way** in the pick'ems, rankings or awards, and are not responsible for them: Jaffett23 is, under these terms." },
    ] },
    { id: "responsabilidad", titulo: "13. Liability", bloques: [
      { p: "Jaffett23 is a free game. To the extent the law allows, we are not liable for indirect damages or lost profits arising from the use of, or inability to use, the platform, nor for errors in sports information provided by third parties. None of the above limits our liability for intent, bad faith or anything Mexican law does not allow us to exclude." },
      { p: "Which data we keep, why, and how to ask us to delete it is in the privacy notice, which is part of these terms." },
    ] },
    { id: "cambios", titulo: "14. Changes, governing law and contact", bloques: [
      { p: "These terms carry a version and date at the bottom. We distinguish two kinds of change:" },
      { tabla: { encabezados: ["Kind", "What changes", "How it is announced"], filas: [
        ["Material", "The rules of the game, what you can or cannot do, or what we do with your data", "We ask you to accept them in the app before continuing"],
        ["Minor", "Wording, a contact detail, a clarification", "The new version is published"],
      ] } },
      { p: "Asking you to accept again over a corrected comma teaches you to accept without reading, and then on the day the change matters you won't read it either. If you disagree with a material change, you can download your data and delete your account." },
      { p: `These terms are governed by the laws of the United Mexican States. For any dispute, the parties submit to the competent courts of Santiago de Querétaro, Querétaro, waiving any other jurisdiction that might apply. If any clause were found invalid, the rest remains in force. For any question, complaint or report: ${CONTACT}.` },
    ] },
  ],
};

const privacidad: TextoLegal = {
  titulo: "Privacy notice",
  entrada: GOVERNS,
  secciones: [
    { id: "responsable", titulo: "1. Who is responsible for your data", bloques: [
      { p: "Jaffett23 is a personal project of Braulio Robles, an individual, who is responsible for processing the personal data collected in the Jaffett23 app and at jaffett23.com." },
      { tabla: { encabezados: ["", ""], filas: [["Responsible party", "Braulio Robles"], ["Address", ADDRESS], ["Contact email", CONTACT], ["Website", "https://jaffett23.com"]] } },
      { p: "That same email is the channel to exercise your rights and for any question about this notice. It is handled directly by the responsible party." },
    ] },
    { id: "datos", titulo: "2. What data we process", bloques: [
      { p: "Only what is needed for you to play. We do not ask for your real name, phone number or address, and we do not use your location." },
      { tabla: { encabezados: ["Data", "Where it comes from"], filas: [
        ["Email address", "You enter it when you sign up, or Google or Apple share it if you sign in with them (Apple may give you a hidden address)"],
        ["Username and Blobatar", "You choose them; the Blobatar is a drawing, not a photo"],
        ["Date of birth", "You enter it when you sign up and it is only used to check that you are 18"],
        ["Country, time zone and language", "You choose the country; the time zone and language come from your phone"],
        ["Your predictions, Last One Standing picks, points and statistics", "Generated as you play"],
        ["Chispas, accessories and challenges", "Generated as you play and shop in the store"],
        ["Friendships, blocks and groups", "Generated when you add, block or join a group"],
        ["Group images you upload", "Only if you manage a group and upload one. We also keep the automatic filter's result"],
        ["Reports you send", "Only if you report. We keep a snapshot of the moment (for example, the group's name) so we can review it"],
        ["Your phone's notification token", "Only if you turn notifications on. It is deleted when you turn them off, when the phone stops accepting them or when you delete your account"],
        ["Log of notifications and your preferences", "Generated when they are sent and when you set them"],
        ["App diagnostics", "Only if you tap «Send diagnostics»: app and system versions and the update log"],
        ["The days you open the app and your first steps", "One is noted per day when you open it (the day, iPhone, Android or web, and the time), when you started playing, which steps you skipped and whether you have seen your first result: to guide you as you start and to count how many people play and how many come back"],
        ["The minigames you play", "Added up per day and mode: how many games, how many you finish and for how long. It tells us how many people play them and helps us improve them. If a game can pay Chispas, how it started is also kept, to check the win, and deleted after 7 days"],
        ["Which network you came from", "Only if you create your account on the web: the network of the last link you opened (for example, TikTok), or that you came without a link. It tells us which networks bring the people who stay and play"],
        ["Account label", "We set it: whether you are a tester, a friend or family of the person who makes Jaffett23. It tells those accounts apart from the ones that come from social networks; it changes nothing in your game"],
        ["Step count, without names", "How many phones reached each step of sign-up and the first pool, per day. It is a number: it does not store who, your IP address or an identifier"],
        ["Google email for the Android test", "Only if you ask to join the test from the web app on Android. It is used to add you to the Google Play testers list and is deleted when the app is released in the store"],
        ["IP address and technical data of your visits", "They stay in the server logs, as with any online service"],
      ] } },
      { p: "We do not process sensitive personal data. The date of birth is not sensitive; we only use it for your age." },
    ] },
    { id: "para-que", titulo: "3. What we use it for", bloques: [
      { p: "For the game to work, without which we cannot provide the service:" },
      { lista: [
        "Store your predictions, calculate your points and build the rankings for your country, your friends and your groups.",
        "Check that you are at least 18.",
        "Show your username, your Blobatar and your groups to whoever is relevant.",
        "Check group images with an automatic filter before publishing them, and handle reports.",
        "Detect and stop abuse, fake accounts and automated use.",
      ] },
      { p: "For things you can turn off whenever you want, while still playing:" },
      { lista: [
        "Notifications: closing reminders, how your round went, friend and group alerts. At most three a day, from 8:00 to 22:00 in your time zone.",
        "Suggesting people you may know, based on the friendships you have already accepted.",
      ] },
      { p: "We do not use your account data for advertising, we do not sell it and we do not build profiles for third parties. Updates by message only reach you if you ask for them (section 11)." },
    ] },
    { id: "encargados", titulo: "4. Who else processes your data", bloques: [
      { p: "Jaffett23 does not sell, rent or share your personal data. We make no transfers to third parties. What we do have are providers that process it on our instructions and only to provide us their service; the law calls them processors:" },
      { tabla: { encabezados: ["Provider", "What for"], filas: [
        ["Supabase", "Database, sign-in and storage of group images"],
        ["Vercel", "Website hosting and server logs"],
        ["Expo", "Delivering notifications to your phone and app updates: it receives your phone's token and the text of the notification"],
        ["Apple and Google", "Sign-in if you choose their button, and delivering system notifications"],
        ["OpenAI", "Checking group images with an automatic filter before publishing them: it receives only the image"],
        ["Resend", "Sending the emails we send you"],
        ["Meta (WhatsApp, Messenger and Instagram)", "Only if you message us there: delivering the messages between you and Jaffett23. It receives your number or profile, your profile name and the messages"],
      ] } },
      { p: "All of them operate outside Mexico, mainly in the United States, so your data is processed there. None is authorized to use it for anything other than what this table says." },
      { p: "Matches, kickoff times and results come from external services, and Pronos's comments are written by an Anthropic model. There the flow goes the other way: we read from them or send them match data. We do not send them any of your data." },
    ] },
    { id: "plazos", titulo: "5. How long we keep it", bloques: [
      { p: "For as long as you have your account. When you delete it, the account stays deactivated for 14 days so you can change your mind; after that everything is deleted, except what the law requires us to keep." },
      { tabla: { encabezados: ["Data", "Period"], filas: [
        ["Account and everything it generates while playing", "Until you delete it, plus 14 days"],
        ["Group image rejected by the filter", "Deleted immediately; the record that it existed, without the image, 1 year"],
        ["Reports and their snapshot", "2 years"],
        ["App diagnostics you send", "90 days"],
        ["The days you open the app and your minigame use", "90 days"],
        ["Email for the Android test", "Until the app is released to production on Google Play, or until you delete your account"],
        ["Conversations on WhatsApp, Messenger or Instagram", "1 year after the last message; the updates list, until you opt out"],
        ["Server logs", "Whatever the provider sets, usually days"],
      ] } },
      { p: "Database backups replace themselves within a few days; deleted data disappears from them within that period." },
    ] },
    { id: "derechos", titulo: "6. Your rights and how to exercise them", bloques: [
      { p: "You have the right to access your data, correct it, cancel it and object to its use (the ARCO rights), and to withdraw your consent. You can exercise most of them yourself, without writing to us:" },
      { tabla: { encabezados: ["Right", "Where"], filas: [
        ["Access", "Me › Settings › «Download my data»: a file with everything we keep about you"],
        ["Correction", "Me: your username, your Blobatar and your leagues are edited there"],
        ["Cancellation", "Me › Settings › «Delete my account», or jaffett23.com/borrar-cuenta"],
        ["Objection and withdrawal", "The notification switches in Me › Settings, and your phone's permissions"],
      ] } },
      { p: `If you prefer to ask in writing, or your request doesn't fit those buttons, write to us at ${CONTACT} with your username and what you need. We have 20 business days to reply and 15 more to carry it out if it applies. If you believe we did not handle your request, you can turn to the personal data protection authority.` },
    ] },
    { id: "cookies", titulo: "7. Cookies", bloques: [
      { p: "The app does not use cookies. The jaffett23.com website uses two first-party, necessary cookies: your session, so you don't have to sign in again on every page, which lasts while the session is open; and the origin cookie, which stores only which network you came from (for example, «tt» for TikTok) for 30 days, to count how many people each network brings. If you create your account on the web, that origin is saved with it, to know which networks bring the people who stay and play. We have no tracking pixels, third-party cookies or advertising, which is why you won't see a banner asking for permission." },
    ] },
    { id: "menores", titulo: "8. Minors", bloques: [
      { p: "Jaffett23 is only for people 18 and older. We do not knowingly collect data from minors. If we find that an account belongs to a minor, we delete it with all its data; if you know of one, write to us." },
    ] },
    { id: "proteccion", titulo: "9. How we protect it", bloques: [
      { lista: [
        "Passwords are never stored in plain text: only a cryptographic hash that does not allow recovering them.",
        "The database enforces row-level security: each query can only read what belongs to whoever makes it, and that rule lives in the database, not in the app.",
        "Nobody sees your predictions until the match closes, not your friends and not your groups.",
        "A group image stays in private storage until it passes the filter; only then is it published.",
        "Keys with elevated permissions never reach your phone or the browser.",
      ] },
      { p: "No measure is infallible. If there were ever a breach affecting your rights, we will let you know without delay." },
    ] },
    { id: "cambios", titulo: "10. Changes to this notice", bloques: [
      { p: "This notice carries a version and date at the bottom. We distinguish two kinds of change:" },
      { tabla: { encabezados: ["Kind", "Example", "How it is announced"], filas: [
        ["Material", "A new purpose, a new type of data or a transfer", "We ask you to accept it in the app before continuing"],
        ["Minor", "Wording, a new provider, an updated address", "A notice in the app and the version is recorded"],
      ] } },
    ] },
    { id: "whatsapp", titulo: "11. If you message us on WhatsApp, Messenger or Instagram", bloques: [
      { p: "Jaffett23 has a WhatsApp Business account, a WhatsApp Channel and pages on Facebook and Instagram. Following the Channel or the pages gives us no data about you: in the Channel we can't see your number or your name." },
      { p: "If you message us on WhatsApp, Messenger or Instagram, we process your number or profile, your profile name and the messages you send, only to reply. We don't link them to your Jaffett23 account or store them in our database. If you send us your Google email for the Android test, it follows the rule in section 2: it is only used to add you to the list and is deleted when the app is released on Google Play." },
      { p: "If you write «ALTA», we add you to the updates list: matchday deadlines, Pronos results and app news, at most three messages a week. Write «BAJA» anytime and nothing else arrives." },
      { p: `Conversations are kept for one year after the last message; the list, until you opt out. Messages are delivered by Meta, owner of WhatsApp, Messenger and Instagram, under its own terms. To exercise your rights over this data, write to us there or at ${CONTACT}.` },
    ] },
  ],
};

const reglas: TextoLegal = {
  titulo: "Official rules",
  entrada: GOVERNS,
  paraTodos: "For every game",
  juegos: [{ id: "quiniela", nombre: "Pick'em" }, { id: "ultimo-en-pie", nombre: "Last One Standing" }, { id: "fantasy", nombre: "Fantasy" }],
  secciones: [
    { id: "como", juego: "quiniela", titulo: "1. How to play", bloques: [
      { p: "You choose the leagues you play: NFL and Liga MX come on by default and you can add LaLiga, Premier League, Serie A and Champions League. For each match you enter the score you think it will have. Removing a league deletes nothing: your points and predictions stay and you still count in its ranking." },
      { p: "Nobody pays to play and nobody wins anything of monetary value. What you win is your place in the rankings and the awards." },
    ] },
    { id: "puntos", juego: "quiniela", titulo: "2. How points are earned", bloques: [
      { p: "Each match awards up to **3 points**:" },
      { tabla: { encabezados: ["You get right", "Points"], filas: [["The home team's goals (or points)", "1"], ["The away team's goals (or points)", "1"], ["Who wins, or that it's a draw", "1"]] } },
      { p: "The exact score is worth 3 because it gets all three right; **there is no extra bonus**. Exact scores are counted separately and break ties. The score counts at the end of regulation time plus any extra time the league plays; penalties only decide who wins a knockout tie and do not change the score." },
    ] },
    { id: "marcadores", juego: "quiniela", titulo: "3. Which scores you can enter", bloques: [
      { p: "Soccer: 0 to 20 per team. NFL: 0 to 100 per team. A score outside that range is not saved." },
    ] },
    { id: "cierre", juego: "quiniela", titulo: "4. When each match closes", bloques: [
      { p: "Each match closes separately, **at its kickoff time**, measured by our server's clock and not your phone's. Until then you can change your score as many times as you want; afterwards you can't. A match without your prediction earns no points." },
    ] },
    { id: "jornadas", juego: "quiniela", titulo: "5. Rounds", bloques: [
      { p: "Matches are grouped into the rounds each league publishes (weeks, in the NFL). If a league brings a match forward or postpones it to another date, the match **stays in its official round** and its points count there; the app alerts you about it separately, with its own closing time. In the Liga MX Liguilla and in knockout stages, each round is a round." },
    ] },
    { id: "pretemporada", juego: "quiniela", titulo: "6. The preseason doesn't count", bloques: [
      { p: "NFL preseason games can be predicted, but they do not count toward the season ranking." },
    ] },
    { id: "correcciones", juego: "quiniela", titulo: "7. Cancelled matches and corrected times or scores", bloques: [
      { p: "A cancelled match gives no points to anyone. If a kickoff time or a score is corrected later, points are recalculated with the correct data, even if you already saw them. Kickoff times are checked against a second source; if a match changes time, its closing time changes with it." },
    ] },
    { id: "tablas", juego: "quiniela", titulo: "8. Rankings", bloques: [
      { p: "Each league has a season ranking and a ranking for each round, in three scopes: your country, your friends and each group you play in. Pronos appears in all of them as one more player." },
    ] },
    { id: "desempates", juego: "quiniela", titulo: "9. Tiebreaks", bloques: [
      { p: "The same rule for every ranking:" },
      { numerada: ["Most points.", "Most exact scores.", "Most correct results (who wins or that it's a draw).", "Whoever sent their first prediction of the season earlier."] },
      { p: "Whoever ties on all four shares the place, and the next place is skipped (1, 2, 2, 4)." },
    ] },
    { id: "grupos", juego: "quiniela", titulo: "10. Groups", bloques: [
      { p: "A group plays a single league and a single game, which cannot be changed after it is created, and allows up to 100 members. Its ranking is calculated per season with the same scoring and tiebreak rules. Other members' predictions become visible when each match closes; before that you can only see who has filled in. The rules for removing someone are in the terms." },
    ] },
    { id: "pronos", juego: "quiniela", titulo: "11. Pronos", bloques: [
      { p: "Pronos is the Jaffett23 account that plays against everyone. It fills in its pick'ems with a statistical model, before closing like anyone else, and competes in the rankings under the same rules, with no advantages or exceptions." },
    ] },
    { id: "pozo", juego: "quiniela", titulo: "12. The Social Pot", bloques: [
      { lista: [
        "It is set up by whoever manages a quiniela group, for a round that has not started. There is one pot per group and round.",
        "The fee goes from 10 to 200 Chispas, in steps of 10. It is paid only with Chispas earned by playing.",
        "Joining is optional. You can join or leave until the first match of the round starts; if you leave, you get your fee back. Pronos does not join.",
        "With three or more people in, **60%** goes to first place, **30%** to second and **10%** to third, by that round's points. With two, it all goes to first place. With fewer than two, the pot is cancelled and the fee is returned.",
        "Those who tie pool what their places are owed and split it evenly. If one Chispa is left over from rounding, it goes to the best placed.",
        "The manager can cancel the pot before the first match, and everyone gets their fee back.",
        "If you leave the group before the pot closes, you get your fee back. If you leave after, you still take part in that pot.",
        "If a score is corrected after the payout, the payout is not redone.",
      ] },
    ] },
    { id: "ultimo-en-pie", juego: "ultimo-en-pie", titulo: "1. How to play", bloques: [
      { lista: [
        "Each round you pick **one team**, which has to **win**. If it draws or loses, you lose a life; if you don't pick, too.",
        "You start with **five lives** per edition. The life is taken when your team's match ends.",
        "You can't repeat a team in the same edition. If you have already used every eligible team, they reset.",
        "A postponed match voids your pick: it costs no life and the team becomes available again.",
        "Each season is played in editions: two in LaLiga, Premier League and Serie A (one per half), and one in the NFL and in each Liga MX tournament.",
        "Ranking order: most lives; then, highest goal difference added up across your picked teams. Among those eliminated, whoever fell later ranks higher. If everyone runs out of lives, the ranking stays as it ended.",
        "If you make your first pick after the edition's first round, you play as a **spectator**: you pick and have lives, but you are on a separate list and off the podium. In the next edition you join normally.",
        "In a Last One Standing group, your pick for the round counts for all your groups and for your country; the group's lives are counted from when it started.",
      ] },
    ] },
    { id: "fantasy", juego: "fantasy", titulo: "1. What it is", bloques: [
      { p: "In Fantasy you build a squad of real players from a league and add up the points they score in their matches. It is played by **edition** (a tournament or a season, depending on the league) and only regular rounds count: playoffs and knockout rounds don't. Nobody pays to play and nobody wins anything of monetary value." },
    ] },
    { id: "fantasy-plantilla", juego: "fantasy", titulo: "2. Your squad", bloques: [
      { lista: [
        "It has **14 players**: 11 starters and 3 on the bench, in the order they come in.",
        "Your starters form a valid lineup: 1 goalkeeper, 3 to 5 defenders, 2 to 5 midfielders and 1 to 3 forwards. The squad holds at most 2 goalkeepers and **3 players from the same team**.",
        "You pick a **captain** and a **vice-captain** among your starters. The captain scores **double**; if they don't play, the vice-captain doubles.",
        "If a starter ends the round without minutes, the first player on your bench who played and keeps a valid lineup comes in.",
        "Your squad carries over from one round to the next on its own.",
      ] },
    ] },
    { id: "fantasy-presupuesto", juego: "fantasy", titulo: "3. Prices and budget", bloques: [
      { lista: [
        "Each player has a price **fixed for the whole edition**, from 5 to 23, based on their recent points: the best in each position costs 23.",
        "You start each edition with a budget of **150**, and your full squad can't cost more than that.",
        "The round's challenges raise it when the round closes, up to **200**. What you earn isn't lost during the edition; in the next one you start again at 150.",
      ] },
    ] },
    { id: "fantasy-cambios", juego: "fantasy", titulo: "4. Transfers and locking", bloques: [
      { lista: [
        "Each player **locks at the kickoff time of their match**, measured by our server's clock. From then on they can't come in, go out, move between starters and bench, or get or lose the armband. Those who haven't played yet can still be moved.",
        "Your first squad of the edition is built with no limit. After that you have **2 transfers per round**, which don't roll over. A transfer is a player coming into your squad: moving someone between starters and bench, or changing the captain, doesn't count.",
        "A postponed match, or one moved outside its round, counts as **no minutes** in that round. A closed round doesn't change with what happens later.",
      ] },
    ] },
    { id: "fantasy-puntos", juego: "fantasy", titulo: "5. How points are earned", bloques: [
      { tabla: { encabezados: ["Action", "GK", "DEF", "MID", "FWD"], filas: [
        ["Playing under 60'", "1", "1", "1", "1"],
        ["Playing 60' or more", "2", "2", "2", "2"],
        ["Goal", "6", "6", "5", "4"],
        ["Assist", "3", "3", "3", "3"],
        ["Clean sheet (60' or more on the pitch without conceding)", "4", "4", "1", "—"],
        ["Every 3 saves", "1", "—", "—", "—"],
        ["Penalty saved", "5", "—", "—", "—"],
        ["Every 2 goals conceded while on the pitch", "−1", "−1", "—", "—"],
        ["Penalty missed", "−2", "−2", "−2", "−2"],
        ["Yellow card", "−1", "−1", "−1", "−1"],
        ["Red card", "−3", "−3", "−3", "−3"],
        ["Own goal", "−2", "−2", "−2", "−2"],
      ] } },
      { p: "A player with no minutes scores nothing, negatives included. On the pitch, tapping a player who has played shows where each point comes from." },
    ] },
    { id: "fantasy-retos", juego: "fantasy", titulo: "6. The round's challenges", bloques: [
      { p: "They raise your budget when the round closes. The eleven who scored count, including whoever came in from the bench; «Six starters» looks at the eleven you picked." },
      { tabla: { encabezados: ["Challenge", "What it takes", "Budget"], filas: [
        ["Six starters", "At least 6 of your 11 starters started their matches.", "+3"],
        ["Over 25", "More than 25 points in the round, with the captain's double.", "+3"],
        ["Wall or rout", "Your goalkeeper keeps a clean sheet, or your eleven score 3 goals or more. Counts once.", "+3"],
        ["Fair play", "Your eleven played and none was booked.", "+3"],
      ] } },
      { p: "At most **+12 per round**." },
    ] },
    { id: "fantasy-tablas", juego: "fantasy", titulo: "7. Rankings", bloques: [
      { p: "Fantasy has a ranking for the edition and for each round, in your country and with your friends. Equal points share the place, podium included (1, 1, 3): there is no tiebreak here. Someone else's squad becomes visible as their players lock, like pick'em predictions." },
    ] },
    { id: "chispas", titulo: "Challenges and Chispas", bloques: [
      { p: "Weekly challenges and achievements pay Chispas, the game's currency. So does your first win of the day in the Last Thread minigame, if you play it yourself and against Pronos. Chispas are used in your Blobatar's accessory store. They have no monetary value, cannot be bought, cannot be transferred —except through the payout of a Social Pot— and cannot be exchanged for anything outside the game. The amount of each challenge is published in the app and may change." },
    ] },
    { id: "cambios", titulo: "If these rules change", bloques: [
      { p: "These rules carry a version and date. A change affecting how points are earned is announced before it takes effect and is never applied retroactively: what has already been played stays as it was." },
    ] },
  ],
};

export const en: Record<Cual, TextoLegal> = { terminos, privacidad, reglas };
