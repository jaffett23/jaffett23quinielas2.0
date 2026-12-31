/**
 * Los textos legales de la v2, en español. Aprobados por Braulio el 2 de diciembre de 2026
 * (documento «Jaffett23 · Textos legales»). El español es el que manda; el inglés (en.ts) es
 * su traducción fiel. Cambiar uno sin el otro rompe la prueba de forma (legal.test.ts).
 */
import type { Cual, TextoLegal } from "./tipos.ts";

const CONTACTO = "ayuda@jaffett23.com";
const DOMICILIO = "C. Armando Birlain Shafler 2001, Corporativo 2, Piso 3, Centro Sur, 76090 Santiago de Querétaro, Querétaro, México";

const terminos: TextoLegal = {
  titulo: "Términos y condiciones",
  secciones: [
    { id: "que-es", titulo: "1. Qué es Jaffett23", bloques: [
      { p: "Jaffett23 es una plataforma de quinielas deportivas. Predices el marcador exacto de los partidos de las ligas disponibles —hoy la NFL, la Liga MX, LaLiga, la Premier League, la Serie A y la UEFA Champions League—, ganas puntos según lo que aciertes y compites contra tu país, tus amigos y los grupos en los que participes. También puedes jugar Último en pie: eliges un equipo por jornada y sobrevive quien no se queda sin vidas. Y Fantasy: armas una plantilla de jugadores reales y sumas sus puntos." },
      { p: "**Sin costo de entrada, sin apuestas y sin premios.** No se paga por participar, no se apuesta dinero ni nada de valor, y no se reparte ningún premio. Jaffett23 es un juego de conocimiento deportivo y presunción entre amigos, y nada más que eso." },
      { p: "Puedes usarlo en la app de iPhone, en la de Android y en jaffett23.com. Hoy el servicio es gratuito. Si alguna vez existiera una función de pago, sería opcional, se anunciaría con antelación y nunca consistiría en cobrar por participar en una quiniela ni daría ventaja en las tablas." },
      { p: "Jaffett23 es un proyecto personal de Braulio Robles. No es una empresa de apuestas, no está afiliado a ninguna casa de apuestas y no enlaza a ninguna." },
    ] },
    { id: "quien", titulo: "2. Quién puede usarlo", bloques: [
      { p: "Solo personas **mayores de 18 años**. Al registrarte declaras tu fecha de nacimiento y que es verdadera. Si detectamos que una cuenta pertenece a un menor de edad, la eliminamos junto con todos sus datos." },
      { lista: [
        "Una cuenta por persona. Crear varias para ocupar más lugares en las tablas, sumar más Chispas o influir en un grupo es motivo de baja de todas ellas.",
        "Puedes entrar con tu correo, con Google o con Apple. Tu cuenta es tuya y no se presta ni se transfiere; lo que pase con tu sesión abierta es responsabilidad tuya.",
        "El nombre de usuario no puede suplantar a otra persona, hacerse pasar por Jaffett23 ni ser ofensivo.",
      ] },
    ] },
    { id: "reglas", titulo: "3. Las reglas del juego", bloques: [
      { p: "Las reglas completas de puntuación, de Último en pie, de Fantasy y de los grupos están en las reglas oficiales, que forman parte de estos términos. Lo que importa aquí es cómo se aplican:" },
      { lista: [
        "Cada partido cierra a la hora de su inicio, medida por el reloj de nuestro servidor y no por el de tu teléfono. Cerrado un partido, tu predicción ya no se puede cambiar: tampoco por soporte, por error propio ni por problemas de conexión.",
        "Las predicciones de los demás no se ven hasta que el partido cierra. Antes solo se sabe si alguien ya llenó, no qué puso.",
        "La pretemporada de la NFL no cuenta para la tabla de la temporada.",
      ] },
    ] },
    { id: "chispas", titulo: "4. Chispas, accesorios y retos", bloques: [
      { p: "Las **Chispas** son la moneda del juego. Se ganan jugando —por ejemplo, con retos semanales y logros— y sirven para comprar accesorios para tu Blobatar y para lo que dentro del juego se anuncie que cuesta Chispas." },
      { lista: [
        "**No tienen valor económico.** No se compran con dinero, no se venden y no se canjean por dinero, bienes ni servicios, dentro ni fuera de Jaffett23. No se transfieren entre cuentas, salvo por el reparto de un Pozo Social.",
        "Son una licencia de uso dentro del juego, no una propiedad. Podemos ajustar un saldo cuando haya un error o un abuso, siempre con registro de por qué.",
        "Los accesorios que obtengas son solo para usarlos en tu Blobatar.",
        "Al borrar tu cuenta se pierden tus Chispas y tus accesorios, sin compensación de ningún tipo.",
      ] },
    ] },
    { id: "grupos", titulo: "5. Grupos", bloques: [
      { p: "Un grupo compite en una sola liga y un solo juego, que no se cambian después de crearlo, y admite hasta 100 miembros. Puede ser privado, con código, o público, en el catálogo de la app." },
      { lista: [
        "Quien lo crea lo administra: puede cambiar el nombre, la imagen y si es público, e invitar con el código.",
        "Puede sacar a un miembro solo por uno de estos motivos: entró sin invitación, cuenta falsa o duplicada, conducta ofensiva, o inactividad (dos jornadas completas sin llenar nada). Quien va en el podio del grupo no se puede sacar. Todo el grupo ve quién sacó a quién y por qué.",
        "Quien sale así no puede volver a entrar a ese grupo y puede reclamar ante Jaffett23, no ante quien administra. Revisamos cada reclamo y podemos levantar el veto o quitarle la administración a quien abuse de ella.",
        "Si quien administra deja de jugar esa liga, la administración pasa al miembro más antiguo que sí la juegue.",
      ] },
      { p: "**Pozo Social.** Quien administra un grupo de quiniela puede armar un pozo para una jornada. Entrar es opcional y cuesta la cuota que fijó quien lo armó, que se paga solo con Chispas ganadas jugando. Al terminar la jornada, la app reparte el pozo entre los mejores colocados de quienes entraron. El pozo es parte del juego: no es una apuesta, no involucra dinero y lo que se reparte son Chispas, que no tienen valor económico ni se canjean por nada. Usar varias cuentas para pasarse Chispas por un pozo es motivo de baja." },
    ] },
    { id: "resultados", titulo: "6. Los resultados pueden estar mal", bloques: [
      { p: "Los calendarios, los horarios y los marcadores los tomamos de proveedores externos y los cotejamos con una segunda fuente. Aun así pueden llegar tarde, incompletos o equivocados." },
      { p: "Cuando un horario o un marcador se corrige, los puntos se recalculan. Tus puntos y tu lugar en una tabla pueden cambiar después de que los viste, incluso horas o días después. No es un error: es la corrección funcionando." },
      { p: "El resultado que vale es el oficial del partido. Si ves una discrepancia, escríbenos y la revisamos. Un partido cancelado no otorga puntos a nadie. No garantizamos que la información deportiva sea exacta, completa ni oportuna, y no respondemos por decisiones que tomes basándote en ella." },
    ] },
    { id: "publicas", titulo: "7. Lo que tú publicas", bloques: [
      { p: "Tu nombre de usuario, los nombres de los grupos que crees y las imágenes que subas como imagen de grupo son contenido tuyo y siguen siendo tuyos. Al publicarlos nos das permiso de mostrarlos dentro de la plataforma a quien corresponda —tus amigos, los miembros de tus grupos, el catálogo de grupos públicos y las tablas— y para nada más. No los usamos con fines publicitarios ni los cedemos a terceros." },
      { p: "**Las imágenes de grupo pasan por un filtro automático** antes de que alguien más las vea. Si el filtro las marca como no aptas, no se publican y se borran. Tres imágenes rechazadas en siete días impiden subir otra durante siete días." },
      { p: "Al publicar contenido te comprometes a que:" },
      { lista: [
        "Tienes derecho a usarlo. La imagen es responsabilidad de quien la sube.",
        "No es ofensivo, discriminatorio, sexual, violento ni ilegal, y no suplanta a ninguna persona ni organización.",
        "Si incluye escudos, logotipos o marcas de clubes o ligas, entiendes que son de sus titulares, que Jaffett23 no está afiliado a ellos y que los retiraremos si su titular lo pide.",
      ] },
      { p: "Puedes **reportar** a una persona o un grupo, y **bloquear** a una persona, desde donde la ves. Atendemos cada reporte en menos de 48 horas. Podemos retirar cualquier contenido que incumpla estos términos, sin aviso previo si el caso es claro." },
    ] },
    { id: "prohibido", titulo: "8. Lo que no se puede hacer", bloques: [
      { lista: [
        "Crear cuentas múltiples, coordinarse para alterar una tabla o manipular de cualquier forma una clasificación.",
        "Llenar predicciones de forma automatizada o con programas que no sean la app o el sitio.",
        "Aprovechar un error para ganar Chispas o accesorios. Si encuentras uno, avísanos.",
        "Usar las invitaciones a grupos o las solicitudes de amistad para mandar mensajes no deseados.",
        "Acosar, amenazar o molestar a otras personas a través de amistades, grupos, nombres o imágenes.",
        "Intentar acceder a datos de otras personas, sondear la seguridad de la plataforma o interferir con su funcionamiento.",
        "Copiar, revender o explotar comercialmente el contenido o los datos de la plataforma.",
      ] },
      { p: "Si encuentras un fallo de seguridad, te agradecemos que nos escribas antes de contárselo a nadie más. No emprenderemos acciones contra quien lo reporte de buena fe y sin causar daño." },
    ] },
    { id: "pronos", titulo: "9. Pronos y la inteligencia artificial", bloques: [
      { p: "Pronos es una cuenta de Jaffett23 que juega contra todos: llena sus quinielas y compite en las tablas como cualquier jugador, sin ventajas. Sus marcadores los decide un modelo estadístico con información pública de los partidos; sus frases y resúmenes los escribe un modelo de lenguaje de Anthropic a partir de esos mismos datos, sin ningún dato tuyo." },
      { p: "Lo que dice Pronos es entretenimiento, no un consejo ni un pronóstico garantizado." },
    ] },
    { id: "baja", titulo: "10. Suspensión y baja", bloques: [
      { p: "Puedes irte cuando quieras. En la app, en Yo › Ajustes, «Borrar mi cuenta» la desactiva al momento y la borra por completo a los 14 días; mientras tanto puedes arrepentirte entrando de nuevo. También puedes pedirlo desde jaffett23.com/borrar-cuenta." },
      { p: "Podemos suspender o eliminar una cuenta que incumpla estos términos, en particular por cuentas múltiples, automatización, manipulación de tablas, abuso de Chispas o acoso. Cuando el incumplimiento no sea grave, avisaremos primero. Si crees que una suspensión fue un error, escríbenos y la revisamos. No hay dinero de por medio en ninguna dirección, así que tampoco hay reembolsos que reclamar." },
    ] },
    { id: "disponibilidad", titulo: "11. Disponibilidad del servicio", bloques: [
      { p: "Jaffett23 se ofrece tal como está y de forma gratuita. No prometemos que esté disponible en todo momento ni libre de errores; puede haber interrupciones por mantenimiento, por fallos nuestros o de los servicios de los que dependemos." },
      { p: "Si la plataforma está caída cuando ibas a llenar tu quiniela, se pierde ese partido. Es la consecuencia honesta de un servicio gratuito sin compromiso de disponibilidad, y preferimos decirlo antes que después." },
      { p: "La app se actualiza a veces sin pasar por la tienda, para corregir errores o mejorar pantallas. Podemos cambiar, suspender o dar por terminado el servicio; si decidiéramos cerrarlo, avisaremos con antelación razonable y podrás descargar tus datos antes." },
    ] },
    { id: "marcas", titulo: "12. Propiedad intelectual y marcas", bloques: [
      { p: "El nombre Jaffett23, su diseño, su código, el Blobatar y sus textos son propiedad de Braulio Robles. Puedes usar la plataforma; eso no te da derechos sobre ella." },
      { p: "NFL, Liga MX, LaLiga, Premier League, Serie A y UEFA Champions League, y los nombres, colores y escudos de sus clubes, son marcas de sus respectivos titulares. **Jaffett23 no está afiliado, patrocinado ni avalado por ninguna liga ni club.** Si eres titular de una marca y quieres que retiremos algo, escríbenos y lo retiramos." },
      { p: "Las apps de la App Store y de Google Play son solo una forma de instalar Jaffett23 en tu teléfono. **Apple y Google no patrocinan, administran ni participan de ninguna manera** en las quinielas, las tablas ni los reconocimientos, y no responden por ellos: quien responde es Jaffett23, con estos términos." },
    ] },
    { id: "responsabilidad", titulo: "13. Responsabilidad", bloques: [
      { p: "Jaffett23 es un juego gratuito. En la medida en que la ley lo permita, no respondemos por daños indirectos ni por lucro cesante derivados del uso o de la imposibilidad de usar la plataforma, ni por errores en la información deportiva que proveen terceros. Nada de lo anterior limita nuestra responsabilidad por dolo, por mala fe, ni por aquello que la ley mexicana no permite excluir." },
      { p: "Qué datos guardamos, para qué y cómo pedir que los borremos está en el aviso de privacidad, que forma parte de estos términos." },
    ] },
    { id: "cambios", titulo: "14. Cambios, ley aplicable y contacto", bloques: [
      { p: "Estos términos llevan versión y fecha al pie. Distinguimos dos tipos de cambio:" },
      { tabla: { encabezados: ["Tipo", "Qué cambia", "Cómo se anuncia"], filas: [
        ["Material", "Las reglas del juego, lo que puedes o no hacer, o lo que hacemos con tus datos", "Te pedimos aceptarlos dentro de la app antes de seguir"],
        ["Menor", "Redacción, un dato de contacto, una aclaración", "Se publica la versión nueva"],
      ] } },
      { p: "Pedirte que aceptes de nuevo por una coma corregida te enseña a aceptar sin leer, y entonces el día que el cambio importe tampoco lo vas a leer. Si no estás de acuerdo con un cambio material, puedes descargar tus datos y borrar tu cuenta." },
      { p: `Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Para cualquier controversia, las partes se someten a los tribunales competentes de Santiago de Querétaro, Querétaro, renunciando a cualquier otro fuero que pudiera corresponderles. Si alguna cláusula resultara inválida, el resto sigue vigente. Para cualquier duda, reclamación o reporte: ${CONTACTO}.` },
    ] },
  ],
};

const privacidad: TextoLegal = {
  titulo: "Aviso de privacidad",
  secciones: [
    { id: "responsable", titulo: "1. Quién es responsable de tus datos", bloques: [
      { p: "Jaffett23 es un proyecto personal de Braulio Robles, persona física, responsable del tratamiento de los datos personales que se recaban en la app de Jaffett23 y en jaffett23.com." },
      { tabla: { encabezados: ["", ""], filas: [["Responsable", "Braulio Robles"], ["Domicilio", DOMICILIO], ["Correo de contacto", CONTACTO], ["Sitio", "https://jaffett23.com"]] } },
      { p: "Ese mismo correo es el canal para ejercer tus derechos y para cualquier duda sobre este aviso. Lo atiende directamente el responsable." },
    ] },
    { id: "datos", titulo: "2. Qué datos tratamos", bloques: [
      { p: "Solo los que hacen falta para que juegues. No pedimos tu nombre real, tu teléfono ni tu dirección, y no usamos tu ubicación." },
      { tabla: { encabezados: ["Dato", "De dónde sale"], filas: [
        ["Correo electrónico", "Lo escribes al registrarte, o lo comparte Google o Apple si entras con ellos (Apple puede darte una dirección oculta)"],
        ["Nombre de usuario y Blobatar", "Los eliges; el Blobatar es un dibujo, no una foto"],
        ["Fecha de nacimiento", "La escribes al registrarte y solo sirve para comprobar que tienes 18 años"],
        ["País, zona horaria e idioma", "El país lo eliges; la zona y el idioma los toma tu teléfono"],
        ["Tus predicciones, elecciones de Último en pie, puntos y estadísticas", "Se generan cuando juegas"],
        ["Chispas, accesorios y retos", "Se generan cuando juegas y compras en la tienda"],
        ["Amistades, bloqueos y grupos", "Se generan cuando agregas, bloqueas o entras a un grupo"],
        ["Imágenes de grupo que subes", "Solo si administras un grupo y subes una. Guardamos también el resultado del filtro automático"],
        ["Reportes que envías", "Solo si reportas. Guardamos una foto del momento (por ejemplo, el nombre del grupo) para poder revisarlo"],
        ["Token de notificaciones de tu teléfono", "Solo si las activas. Se borra al desactivarlas, cuando el teléfono deja de aceptarlas o al borrar la cuenta"],
        ["Registro de avisos y tus preferencias", "Se genera al enviarlos y al configurarlos"],
        ["Diagnóstico de la app", "Solo si tocas «Enviar diagnóstico»: versión de la app, del sistema y el registro de actualizaciones"],
        ["Los días en que abres la app y tus primeros pasos", "Se anota uno por día al abrirla (el día, iPhone, Android o web, y la hora), cuándo empezaste a jugar, qué pasos saltaste y si ya viste tu primer resultado: para guiarte al empezar, contar cuánta gente juega y cuánta regresa"],
        ["Los minijuegos que juegas", "Se suma por día y modo: cuántas partidas, cuántas terminas y cuánto tiempo. Sirve para saber cuánta gente los juega y mejorarlos. Si la partida puede pagar Chispas, también se guarda cómo empezó, para comprobar la victoria, y se borra a los 7 días"],
        ["De qué red llegaste", "Solo si creas tu cuenta en la web: la red del último enlace que abriste (por ejemplo, TikTok), o que entraste sin enlace. Sirve para saber qué redes traen a quienes se quedan a jugar"],
        ["Etiqueta de la cuenta", "La ponemos nosotros: si eres tester, amigo o familia de quien hace Jaffett23. Sirve para distinguir esas cuentas de las que llegan por las redes; no cambia nada de tu juego"],
        ["Cuenta de pasos, sin nombres", "Cuántos teléfonos llegaron a cada paso del registro y de la primera quiniela, por día. Es un número: no guarda quién, ni tu dirección IP, ni un identificador"],
        ["Correo de Google para la prueba de Android", "Solo si pides entrar a la prueba desde la app web en Android. Sirve para agregarte a la lista de verificadores de Google Play y se borra cuando la app salga en la tienda"],
        ["Dirección IP y datos técnicos de tus visitas", "Quedan en los registros del servidor, como en cualquier servicio en línea"],
      ] } },
      { p: "No tratamos datos personales sensibles. La fecha de nacimiento no lo es; solo la usamos para la edad." },
    ] },
    { id: "para-que", titulo: "3. Para qué los usamos", bloques: [
      { p: "Para que el juego funcione, sin las cuales no podemos darte el servicio:" },
      { lista: [
        "Guardar tus predicciones, calcular tus puntos y armar las tablas de tu país, tus amigos y tus grupos.",
        "Comprobar que tienes 18 años cumplidos.",
        "Mostrar tu usuario, tu Blobatar y tus grupos a quien corresponda.",
        "Revisar con un filtro automático las imágenes de grupo antes de publicarlas, y atender reportes.",
        "Detectar y frenar abusos, cuentas falsas y uso automatizado.",
      ] },
      { p: "Para lo que puedes apagar cuando quieras, sin dejar de jugar:" },
      { lista: [
        "Notificaciones: recordatorios de cierre, cómo te fue en la jornada, avisos de amigos y grupos. Como mucho tres al día, de 8:00 a 22:00 en tu zona.",
        "Sugerirte gente que quizá conozcas, a partir de las amistades que ya aceptaste.",
      ] },
      { p: "No usamos los datos de tu cuenta para publicidad, no los vendemos y no hacemos perfiles para terceros. Las novedades por mensaje solo te llegan si las pides (sección 11)." },
    ] },
    { id: "encargados", titulo: "4. Quién más trata tus datos", bloques: [
      { p: "Jaffett23 no vende, alquila ni comparte tus datos personales. No hacemos transferencias a terceros. Lo que sí hay son proveedores que los tratan por instrucción nuestra y solo para prestarnos su servicio; la ley los llama encargados:" },
      { tabla: { encabezados: ["Proveedor", "Para qué"], filas: [
        ["Supabase", "Base de datos, inicio de sesión y almacenamiento de las imágenes de grupo"],
        ["Vercel", "Hospedaje del sitio y registros técnicos del servidor"],
        ["Expo", "Entregar las notificaciones a tu teléfono y las actualizaciones de la app: recibe el token de tu teléfono y el texto del aviso"],
        ["Apple y Google", "Iniciar sesión si eliges su botón, y entregar las notificaciones del sistema"],
        ["OpenAI", "Revisar con un filtro automático las imágenes de grupo antes de publicarlas: recibe solo la imagen"],
        ["Resend", "Enviar los correos que te mandamos"],
        ["Meta (WhatsApp, Messenger e Instagram)", "Solo si nos escribes por ahí: entregar los mensajes entre tú y Jaffett23. Recibe tu número o tu perfil, tu nombre de perfil y los mensajes"],
      ] } },
      { p: "Todos operan fuera de México, principalmente en Estados Unidos, así que tus datos se procesan allá. Ninguno está autorizado a usarlos para algo distinto de lo que dice esta tabla." },
      { p: "Los partidos, horarios y resultados vienen de servicios externos, y las frases de Pronos las escribe un modelo de Anthropic. Ahí el flujo va al revés: nosotros leemos de ellos o les mandamos datos de partidos. No les mandamos ningún dato tuyo." },
    ] },
    { id: "plazos", titulo: "5. Cuánto tiempo los guardamos", bloques: [
      { p: "Mientras tengas tu cuenta. Al borrarla, la cuenta queda desactivada 14 días para que puedas arrepentirte; después se borra todo, salvo lo que la ley nos obligue a conservar." },
      { tabla: { encabezados: ["Dato", "Plazo"], filas: [
        ["Cuenta y todo lo que genera al jugar", "Hasta que la borres, más 14 días"],
        ["Imagen de grupo rechazada por el filtro", "Se borra al momento; el registro de que existió, sin la imagen, 1 año"],
        ["Reportes y su foto del momento", "2 años"],
        ["Diagnósticos de la app que envíes", "90 días"],
        ["Los días en que abres la app y tu uso de los minijuegos", "90 días"],
        ["Correo para la prueba de Android", "Hasta que la app salga a producción en Google Play, o hasta que borres tu cuenta"],
        ["Conversaciones por WhatsApp, Messenger o Instagram", "1 año desde el último mensaje; la lista de novedades, hasta que pidas la baja"],
        ["Registros técnicos del servidor", "Lo que fije el proveedor, normalmente días"],
      ] } },
      { p: "Los respaldos de la base se reemplazan solos en pocos días; un dato borrado desaparece de ellos en ese plazo." },
    ] },
    { id: "derechos", titulo: "6. Tus derechos y cómo ejercerlos", bloques: [
      { p: "Tienes derecho a acceder a tus datos, rectificarlos, cancelarlos y oponerte a su uso (los derechos ARCO), y a revocar tu consentimiento. La mayoría los puedes ejercer tú mismo, sin escribirnos:" },
      { tabla: { encabezados: ["Derecho", "Dónde"], filas: [
        ["Acceso", "Yo › Ajustes › «Descargar mis datos»: un archivo con todo lo que guardamos de ti"],
        ["Rectificación", "Yo: tu usuario, tu Blobatar y tus ligas se editan ahí"],
        ["Cancelación", "Yo › Ajustes › «Borrar mi cuenta», o jaffett23.com/borrar-cuenta"],
        ["Oposición y revocación", "Los interruptores de avisos en Yo › Ajustes, y los permisos de tu teléfono"],
      ] } },
      { p: `Si prefieres pedirlo por escrito, o tu solicitud no encaja en esos botones, escríbenos a ${CONTACTO} con tu usuario y qué necesitas. Tenemos 20 días hábiles para responderte y 15 más para ejecutarlo si procede. Si consideras que no atendimos tu solicitud, puedes acudir a la autoridad de protección de datos personales.` },
    ] },
    { id: "cookies", titulo: "7. Cookies", bloques: [
      { p: "La app no usa cookies. El sitio jaffett23.com usa dos, propias y necesarias: la de tu sesión, para que no tengas que volver a entrar en cada página, que dura mientras la sesión esté abierta; y la del origen, que guarda solo de qué red llegaste (por ejemplo, «tt» si fue TikTok) durante 30 días, para contar cuánta gente trae cada red. Si creas tu cuenta en la web, ese origen se guarda con ella, para saber qué redes traen a quienes se quedan a jugar. No tenemos píxeles de seguimiento, cookies de terceros ni publicidad, y por eso no verás un aviso pidiéndote permiso." },
    ] },
    { id: "menores", titulo: "8. Menores de edad", bloques: [
      { p: "Jaffett23 es solo para mayores de 18 años. No recabamos a sabiendas datos de menores. Si detectamos que una cuenta es de un menor, la borramos con todos sus datos; si sabes de alguna, escríbenos." },
    ] },
    { id: "proteccion", titulo: "9. Cómo los protegemos", bloques: [
      { lista: [
        "Las contraseñas nunca se guardan en claro: solo un resumen criptográfico que no permite recuperarlas.",
        "La base de datos aplica seguridad por fila: cada consulta solo puede leer lo que le corresponde a quien la hace, y esa regla vive en la base, no en la app.",
        "Tus predicciones no las ve nadie hasta que cierra el partido, ni tus amigos ni tus grupos.",
        "Una imagen de grupo queda en un almacén privado hasta que pasa el filtro; solo entonces se publica.",
        "Las llaves con permisos elevados nunca llegan a tu teléfono ni al navegador.",
      ] },
      { p: "Ninguna medida es infalible. Si alguna vez hubiera una vulneración que afecte tus derechos, te avisaremos sin demora." },
    ] },
    { id: "cambios", titulo: "10. Cambios a este aviso", bloques: [
      { p: "Este aviso lleva versión y fecha al pie. Distinguimos dos tipos de cambio:" },
      { tabla: { encabezados: ["Tipo", "Ejemplo", "Cómo se anuncia"], filas: [
        ["Material", "Una finalidad nueva, un tipo de dato nuevo o una transferencia", "Te pedimos aceptarlo dentro de la app antes de seguir"],
        ["Menor", "Redacción, un proveedor nuevo, un domicilio actualizado", "Un aviso dentro de la app y queda registrada la versión"],
      ] } },
    ] },
    { id: "whatsapp", titulo: "11. Si nos escribes por WhatsApp, Messenger o Instagram", bloques: [
      { p: "Jaffett23 tiene una cuenta de WhatsApp Business, un Canal de WhatsApp y páginas en Facebook e Instagram. Seguir el Canal o las páginas no nos da ningún dato tuyo: en el Canal no vemos tu número ni tu nombre." },
      { p: "Si nos escribes por WhatsApp, Messenger o Instagram, tratamos tu número o tu perfil, tu nombre de perfil y los mensajes que nos mandes, solo para contestarte. No los ligamos a tu cuenta de Jaffett23 ni los guardamos en nuestra base. Si nos mandas tu correo de Google para la prueba de Android, sigue la regla de la sección 2: solo sirve para agregarte a la lista y se borra cuando la app salga en Google Play." },
      { p: "Si escribes «ALTA», te sumamos a la lista de novedades: cierres de jornada, resultados de Pronos y lo nuevo de la app, como mucho tres mensajes a la semana. Escribe «BAJA» cuando quieras y no te llega nada más." },
      { p: `Las conversaciones se guardan un año desde el último mensaje; la lista, hasta que pidas la baja. Los mensajes los entrega Meta, dueña de WhatsApp, Messenger e Instagram, con sus propias condiciones. Para ejercer tus derechos sobre estos datos, escríbenos por ahí mismo o a ${CONTACTO}.` },
    ] },
  ],
};

const reglas: TextoLegal = {
  titulo: "Reglas oficiales",
  paraTodos: "Para todos los juegos",
  juegos: [{ id: "quiniela", nombre: "Quiniela" }, { id: "ultimo-en-pie", nombre: "Último en pie" }, { id: "fantasy", nombre: "Fantasy" }],
  secciones: [
    { id: "como", juego: "quiniela", titulo: "1. Cómo se juega", bloques: [
      { p: "Eliges las ligas que juegas: NFL y Liga MX vienen puestas y puedes sumar LaLiga, Premier League, Serie A y Champions League. En cada partido escribes el marcador que crees que tendrá. Quitar una liga no borra nada: tus puntos y predicciones siguen ahí y sigues contando en su tabla." },
      { p: "Nadie paga por jugar y nadie gana nada con valor económico. Lo que se gana es el lugar en las tablas y los reconocimientos." },
    ] },
    { id: "puntos", juego: "quiniela", titulo: "2. Cómo se ganan los puntos", bloques: [
      { p: "Cada partido reparte hasta **3 puntos**:" },
      { tabla: { encabezados: ["Aciertas", "Puntos"], filas: [["Los goles (o puntos) del local", "1"], ["Los goles (o puntos) del visitante", "1"], ["Quién gana, o que empatan", "1"]] } },
      { p: "El marcador exacto vale 3 porque acierta las tres cosas; **no hay bono extra**. Los exactos se cuentan aparte y sirven para desempatar. Cuenta el marcador al final del tiempo reglamentario más la prórroga que juegue la liga; los penales solo deciden quién gana una eliminatoria y no cambian el marcador." },
    ] },
    { id: "marcadores", juego: "quiniela", titulo: "3. Qué marcadores se pueden escribir", bloques: [
      { p: "Fútbol: de 0 a 20 por equipo. NFL: de 0 a 100 por equipo. Un marcador fuera de ese rango no se guarda." },
    ] },
    { id: "cierre", juego: "quiniela", titulo: "4. Cuándo cierra cada partido", bloques: [
      { p: "Cada partido cierra por separado, **a la hora de su inicio**, medida por el reloj de nuestro servidor y no por el de tu teléfono. Hasta entonces puedes cambiar tu marcador cuantas veces quieras; después ya no. Un partido sin predicción tuya no suma puntos." },
    ] },
    { id: "jornadas", juego: "quiniela", titulo: "5. Las jornadas", bloques: [
      { p: "Los partidos se agrupan en las jornadas que publica cada liga (en la NFL, las semanas). Si una liga adelanta o aplaza un partido a otra fecha, el partido **se queda en su jornada oficial** y ahí cuentan sus puntos; la app te avisa de él aparte, con su propio cierre. En la Liguilla de la Liga MX y en las eliminatorias, cada ronda es una jornada." },
    ] },
    { id: "pretemporada", juego: "quiniela", titulo: "6. La pretemporada no cuenta", bloques: [
      { p: "Los partidos de pretemporada de la NFL se pueden predecir, pero no suman a la tabla de la temporada." },
    ] },
    { id: "correcciones", juego: "quiniela", titulo: "7. Partidos cancelados y horarios o marcadores corregidos", bloques: [
      { p: "Un partido cancelado no da puntos a nadie. Si un horario o un marcador se corrige después, los puntos se vuelven a calcular con el dato correcto, aunque ya los hayas visto. Los horarios se cotejan con una segunda fuente; si un partido cambia de hora, su cierre cambia con él." },
    ] },
    { id: "tablas", juego: "quiniela", titulo: "8. Las tablas", bloques: [
      { p: "Cada liga tiene su tabla de la temporada y la de cada jornada, en tres ámbitos: tu país, tus amigos y cada grupo en el que juegas. Pronos aparece en todas como un jugador más." },
    ] },
    { id: "desempates", juego: "quiniela", titulo: "9. Desempates", bloques: [
      { p: "La misma regla para todas las tablas:" },
      { numerada: ["Más puntos.", "Más marcadores exactos.", "Más resultados acertados (quién gana o que empatan).", "Quien envió antes su primera predicción de la temporada."] },
      { p: "Quien empata en los cuatro comparte lugar, y el siguiente lugar se salta (1, 2, 2, 4)." },
    ] },
    { id: "grupos", juego: "quiniela", titulo: "10. Los grupos", bloques: [
      { p: "Un grupo juega una sola liga y un solo juego, que no se cambian después de crearlo, y admite hasta 100 miembros. Su tabla se calcula por temporada con las mismas reglas de puntos y desempates. Las predicciones de los demás miembros se ven cuando cierra cada partido; antes solo se ve quién ya llenó. Las reglas para sacar a alguien están en los términos." },
    ] },
    { id: "pronos", juego: "quiniela", titulo: "11. Pronos", bloques: [
      { p: "Pronos es la cuenta de Jaffett23 que juega contra todos. Llena sus quinielas con un modelo estadístico, antes del cierre como cualquiera, y compite en las tablas con las mismas reglas, sin ventajas ni excepciones." },
    ] },
    { id: "pozo", juego: "quiniela", titulo: "12. El Pozo Social", bloques: [
      { lista: [
        "Lo arma quien administra un grupo de quiniela, para una jornada que no haya empezado. Hay un pozo por grupo y jornada.",
        "La cuota va de 10 a 200 Chispas, de 10 en 10. Solo se paga con Chispas ganadas jugando.",
        "Entrar es opcional. Puedes entrar o salirte hasta que empiece el primer partido de la jornada; si te sales, recuperas tu cuota. Pronos no entra.",
        "Con tres o más personas dentro, se reparte **60 %** al primero, **30 %** al segundo y **10 %** al tercero, según los puntos de esa jornada. Con dos, todo es para el primero. Con menos de dos, el pozo se cancela y la cuota se devuelve.",
        "Quienes empatan juntan lo que toca a sus lugares y lo parten por igual. Si sobra una Chispa por el redondeo, va al mejor colocado.",
        "Quien administra puede cancelar el pozo antes del primer partido, y todos recuperan su cuota.",
        "Si sales del grupo antes de que cierre el pozo, recuperas tu cuota. Si sales después, sigues participando en ese pozo.",
        "Si un marcador se corrige después del reparto, el reparto no se rehace.",
      ] },
    ] },
    { id: "ultimo-en-pie", juego: "ultimo-en-pie", titulo: "1. Cómo se juega", bloques: [
      { lista: [
        "Cada jornada eliges **un equipo**, que tiene que **ganar**. Si empata o pierde, pierdes una vida; si no eliges, también.",
        "Empiezas con **cinco vidas** por edición. La vida se cobra cuando termina el partido de tu equipo.",
        "No puedes repetir equipo en la misma edición. Si ya usaste todos los que se pueden elegir, se reinician.",
        "Un partido aplazado anula tu elección: no cuesta vida y el equipo vuelve a estar disponible.",
        "Cada temporada se juega en ediciones: dos en LaLiga, Premier League y Serie A (una por vuelta), y una en la NFL y en cada torneo de la Liga MX.",
        "Orden de la tabla: más vidas; después, mayor diferencia de goles sumada de tus equipos elegidos. Entre eliminados, quien cayó más tarde va arriba. Si todos se quedan sin vidas, la tabla queda como terminó.",
        "Si haces tu primera elección después de la primera jornada de la edición, juegas como **espectador**: eliges y tienes vidas, pero vas en una lista aparte y sin podio. En la edición siguiente entras normal.",
        "En un grupo de Último en pie, tu elección de la jornada vale para todos tus grupos y para tu país; las vidas del grupo se cuentan desde que arrancó.",
      ] },
    ] },
    { id: "fantasy", juego: "fantasy", titulo: "1. Qué es", bloques: [
      { p: "En Fantasy armas una plantilla con jugadores reales de una liga y sumas los puntos que ellos hacen en sus partidos. Se juega por **edición** (un torneo o una temporada, según la liga) y solo cuentan las jornadas regulares: la liguilla y las eliminatorias no. Nadie paga por jugar y nadie gana nada con valor económico." },
    ] },
    { id: "fantasy-plantilla", juego: "fantasy", titulo: "2. Tu plantilla", bloques: [
      { lista: [
        "Son **14 jugadores**: 11 titulares y 3 en la banca, en el orden en que entran.",
        "Los titulares forman una alineación válida: 1 portero, de 3 a 5 defensas, de 2 a 5 medios y de 1 a 3 delanteros. En la plantilla caben como mucho 2 porteros y **3 jugadores del mismo equipo**.",
        "Eliges **capitán** y **vicecapitán** entre tus titulares. El capitán suma **el doble**; si no juega, dobla el vicecapitán.",
        "Si un titular termina la jornada sin minutos, entra el primero de tu banca que haya jugado y deje una alineación válida.",
        "Tu plantilla pasa sola de una jornada a la siguiente.",
      ] },
    ] },
    { id: "fantasy-presupuesto", juego: "fantasy", titulo: "3. Precios y presupuesto", bloques: [
      { lista: [
        "Cada jugador tiene un precio **fijo toda la edición**, de 5 a 23, calculado con sus puntos recientes: el mejor de cada posición vale 23.",
        "Empiezas cada edición con **150** de presupuesto, y tu plantilla completa no puede costar más que eso.",
        "Los retos de la jornada lo suben al cerrarse la jornada, hasta **200**. Lo ganado no se pierde en la edición; en la siguiente vuelves a empezar en 150.",
      ] },
    ] },
    { id: "fantasy-cambios", juego: "fantasy", titulo: "4. Cambios y cierre", bloques: [
      { lista: [
        "Cada jugador **cierra a la hora de inicio de su partido**, medida por el reloj de nuestro servidor. Desde entonces no entra, no sale, no pasa entre titulares y banca, y no se le pone ni se le quita el gafete. Los que aún no juegan se siguen moviendo.",
        "Tu primera plantilla de la edición se arma sin límite. Después tienes **2 cambios por jornada**, que no se acumulan. Un cambio es un jugador que entra a tu plantilla: mover a alguien entre titulares y banca, o cambiar el capitán, no cuenta.",
        "Un partido pospuesto, o aplazado fuera de su jornada, cuenta como **sin minutos** en esa jornada. Una jornada cerrada no cambia con lo que pase después.",
      ] },
    ] },
    { id: "fantasy-puntos", juego: "fantasy", titulo: "5. Cómo se ganan los puntos", bloques: [
      { tabla: { encabezados: ["Acción", "POR", "DEF", "MED", "DEL"], filas: [
        ["Jugar menos de 60'", "1", "1", "1", "1"],
        ["Jugar 60' o más", "2", "2", "2", "2"],
        ["Gol", "6", "6", "5", "4"],
        ["Asistencia", "3", "3", "3", "3"],
        ["Portería en cero (60' o más en la cancha sin recibir gol)", "4", "4", "1", "—"],
        ["Cada 3 atajadas", "1", "—", "—", "—"],
        ["Penal atajado", "5", "—", "—", "—"],
        ["Cada 2 goles recibidos estando en la cancha", "−1", "−1", "—", "—"],
        ["Penal fallado", "−2", "−2", "−2", "−2"],
        ["Amarilla", "−1", "−1", "−1", "−1"],
        ["Roja", "−3", "−3", "−3", "−3"],
        ["Autogol", "−2", "−2", "−2", "−2"],
      ] } },
      { p: "Un jugador sin minutos no suma nada, tampoco lo negativo. En la cancha, al tocar a un jugador que ya jugó, ves de dónde sale cada punto." },
    ] },
    { id: "fantasy-retos", juego: "fantasy", titulo: "6. Los retos de la jornada", bloques: [
      { p: "Suben tu presupuesto al cerrarse la jornada. Cuentan los once que sumaron, con quien entró de la banca; «Seis titulares» mira a los once que pusiste." },
      { tabla: { encabezados: ["Reto", "Qué pide", "Presupuesto"], filas: [
        ["Seis titulares", "Al menos 6 de tus 11 titulares fueron titulares en sus partidos.", "+3"],
        ["Más de 25", "Más de 25 puntos en la jornada, con el doble del capitán.", "+3"],
        ["Muro o goleada", "Tu portero con la portería en cero, o 3 goles o más entre tus once. Vale una vez.", "+3"],
        ["Juego limpio", "Tus once jugaron y ninguno vio tarjeta.", "+3"],
      ] } },
      { p: "Como mucho, **+12 por jornada**." },
    ] },
    { id: "fantasy-tablas", juego: "fantasy", titulo: "7. Las tablas", bloques: [
      { p: "Fantasy tiene tabla de la edición y de cada jornada, en tu país y con tus amigos. Con los mismos puntos se comparte el lugar, también en el podio (1, 1, 3): aquí no hay desempate. La plantilla de otra persona se ve conforme cierran sus jugadores, como las predicciones de la quiniela." },
    ] },
    { id: "chispas", titulo: "Retos y Chispas", bloques: [
      { p: "Los retos semanales y los logros pagan Chispas, la moneda del juego. También las paga la primera victoria del día en el minijuego Último hilo, si juegas tú y contra Pronos. Las Chispas sirven para la tienda de accesorios de tu Blobatar. No tienen valor económico, no se compran, no se transfieren —salvo por el reparto de un Pozo Social— y no se canjean por nada fuera del juego. Los montos de cada reto se publican en la app y pueden cambiar." },
    ] },
    { id: "cambios", titulo: "Si estas reglas cambian", bloques: [
      { p: "Estas reglas llevan versión y fecha. Un cambio que afecte cómo se ganan los puntos se anuncia antes de que empiece a valer y nunca se aplica hacia atrás: lo ya jugado se queda como estaba." },
    ] },
  ],
};

export const es: Record<Cual, TextoLegal> = { terminos, privacidad, reglas };
